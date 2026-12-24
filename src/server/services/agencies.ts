import { createHash, randomBytes } from "node:crypto";
import type { z } from "zod";
import type { AgencyRole } from "@/generated/prisma/enums";
import type { agencySchema, agencyUpdateSchema, certificateSchema, invitationSchema, memberChangeSchema } from "@/lib/validation/provider";
import { db } from "@/server/db";
import { conflict, forbidden, notFound, signedOut } from "@/server/errors";
import { sendInvitation } from "@/server/jobs/email";
import { canEditAgency, canManageMember, canViewAgencyWorkspace, canViewInvitations, type MaybeActor } from "@/server/policies";
import { writeAudit } from "./audit";
import { certificateState } from "./certificates";
import { listPublished } from "./properties";
import { acceptProviderTerms, isDuplicate } from "./providers";

const INVITATION_DAYS = 7;
const MAX_OPEN_INVITATIONS = 50;
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
const slugify = (name: string) => name.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "agency";

export async function createAgency(actor: MaybeActor, input: z.infer<typeof agencySchema>) {
  if (!actor) throw signedOut();
  const { userId } = actor;
  const slug = slugify(input.name);
  const taken = await db.agency.findUnique({ where: { slug }, select: { id: true } });
  return db.$transaction(async (tx) => {
    const agency = await tx.agency.create({
      data: {
        name: input.name, slug: taken ? `${slug}-${randomBytes(3).toString("hex")}` : slug,
        registrationNumber: input.registrationNumber || null,
        certificateNumber: input.certificateNumber, certificateExpiry: new Date(input.certificateExpiry),
        memberships: { create: { userId, role: "OWNER" } },
      },
      select: { id: true, slug: true },
    });
    await acceptProviderTerms(tx, userId);
    await tx.user.update({ where: { id: userId }, data: { wantsToAdvertise: true } });
    await writeAudit(tx, { actorId: userId, action: "agency.created", recordType: "Agency", recordId: agency.id });
    return agency;
  });
}

export async function updateAgency(actor: MaybeActor, agencyId: string, input: z.infer<typeof agencyUpdateSchema>) {
  if (!actor || !canViewAgencyWorkspace(actor, agencyId)) throw notFound();
  if (!canEditAgency(actor, agencyId)) throw forbidden("Only the agency's owner can change its details.");
  return db.$transaction(async (tx) => {
    // The public address stays the same when the name changes, so shared links keep working.
    const agency = await tx.agency.update({
      where: { id: agencyId },
      data: { ...input, registrationNumber: input.registrationNumber || null, certificateExpiry: new Date(input.certificateExpiry) },
      select: { id: true, name: true },
    });
    await writeAudit(tx, { actorId: actor.userId, action: "agency.updated", recordType: "Agency", recordId: agencyId, details: { certificateNumber: input.certificateNumber, certificateExpiry: input.certificateExpiry } });
    return agency;
  });
}

/** Members enter only their own certificate. */
export async function updateOwnCertificate(actor: MaybeActor, agencyId: string, input: z.infer<typeof certificateSchema>) {
  if (!actor || !canViewAgencyWorkspace(actor, agencyId)) throw notFound();
  await db.agencyMembership.updateMany({
    where: { agencyId, userId: actor.userId, status: "ACTIVE" },
    data: { certificateNumber: input.certificateNumber, certificateExpiry: new Date(input.certificateExpiry) },
  });
  return { ok: true };
}

export async function getAgencyWorkspace(actor: MaybeActor, agencyId: string) {
  if (!actor || !canViewAgencyWorkspace(actor, agencyId)) throw notFound();
  const mayInvite = canViewInvitations(actor, agencyId);
  const agency = await db.agency.findUnique({
    where: { id: agencyId },
    select: {
      id: true, slug: true, name: true, registrationNumber: true, certificateNumber: true, certificateExpiry: true,
      memberships: {
        where: { status: "ACTIVE" }, orderBy: { startedAt: "asc" },
        select: { id: true, role: true, startedAt: true, certificateNumber: true, certificateExpiry: true, user: { select: { id: true, name: true, email: true } } },
      },
      invitations: {
        where: { acceptedAt: null, expiresAt: { gt: new Date() } }, orderBy: { createdAt: "desc" },
        select: { id: true, email: true, role: true, expiresAt: true },
      },
    },
  });
  if (!agency) throw notFound();
  const { memberships, invitations, ...rest } = agency;
  return {
    ...rest,
    certificate: certificateState(rest.certificateNumber, rest.certificateExpiry),
    canEdit: canEditAgency(actor, agencyId),
    mayInvite,
    mayInviteManagers: canManageMember(actor, agencyId, "MANAGER"),
    invitations: mayInvite ? invitations.map((i) => ({ ...i, canCancel: canManageMember(actor, agencyId, i.role) })) : [],
    members: memberships.map((m) => ({
      ...m, isSelf: m.user.id === actor.userId, canManage: canManageMember(actor, agencyId, m.role),
      certificate: certificateState(m.certificateNumber, m.certificateExpiry),
    })),
  };
}

export async function inviteMember(actor: MaybeActor, agencyId: string, input: z.infer<typeof invitationSchema>) {
  if (!actor || !canViewAgencyWorkspace(actor, agencyId)) throw notFound();
  if (!canManageMember(actor, agencyId, input.role)) throw forbidden("You cannot invite people to this role.");

  const token = randomBytes(32).toString("base64url");
  const agency = await db.$transaction(async (tx) => {
    const member = await tx.agencyMembership.findFirst({ where: { agencyId, status: "ACTIVE", user: { email: input.email } }, select: { id: true } });
    if (member) throw conflict("This person is already a member.");
    const open = await tx.agencyInvitation.findMany({ where: { agencyId, acceptedAt: null, expiresAt: { gt: new Date() } }, select: { id: true, email: true, role: true } });
    const earlier = open.filter((i) => i.email === input.email);
    if (earlier.some((i) => !canManageMember(actor, agencyId, i.role))) throw forbidden("The agency's owner has already invited this person.");
    if (open.length - earlier.length >= MAX_OPEN_INVITATIONS) throw conflict("Too many open invitations. Cancel some first.");
    // A new invitation replaces the earlier one, so only the newest link works.
    await tx.agencyInvitation.deleteMany({ where: { id: { in: earlier.map((i) => i.id) } } });
    const invitation = await tx.agencyInvitation.create({
      data: { agencyId, email: input.email, role: input.role, invitedById: actor.userId, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + INVITATION_DAYS * 86_400_000) },
      select: { id: true, agency: { select: { name: true } } },
    });
    await writeAudit(tx, { actorId: actor.userId, action: "agency.member_invited", recordType: "Agency", recordId: agencyId, details: { invitationId: invitation.id, role: input.role } });
    return invitation.agency;
  });
  const site = process.env.BETTER_AUTH_URL ?? "http://localhost:3000";
  await sendInvitation(input.email, agency.name, input.role === "AGENT" ? "an agent" : "a manager", `${site}/invitations/${token}`);
  return { ok: true };
}

export async function cancelInvitation(actor: MaybeActor, agencyId: string, invitationId: string) {
  if (!actor || !canViewInvitations(actor, agencyId)) throw notFound();
  const invitation = await db.agencyInvitation.findFirst({ where: { id: invitationId, agencyId, acceptedAt: null }, select: { role: true } });
  if (!invitation) throw notFound();
  if (!canManageMember(actor, agencyId, invitation.role)) throw forbidden();
  await db.agencyInvitation.deleteMany({ where: { id: invitationId, acceptedAt: null } });
  return { ok: true };
}

/** Shown to whoever holds the link, so it says nothing about who was invited. */
export async function getInvitation(actor: MaybeActor, token: string) {
  const invitation = await db.agencyInvitation.findUnique({
    where: { tokenHash: hashToken(token) },
    select: { id: true, agencyId: true, email: true, role: true, invitedById: true, expiresAt: true, acceptedAt: true, agency: { select: { name: true, status: true } } },
  });
  if (!invitation || invitation.acceptedAt || invitation.expiresAt < new Date() || invitation.agency.status !== "ACTIVE") return null;
  return { ...invitation, isForActor: actor?.email.toLowerCase() === invitation.email.toLowerCase() };
}

export async function acceptInvitation(actor: MaybeActor, token: string) {
  if (!actor) throw signedOut();
  const invitation = await getInvitation(actor, token);
  if (!invitation) throw notFound();
  if (!invitation.isForActor) throw forbidden("This invitation was sent to a different email address.");
  const { agencyId, role } = invitation;
  try {
    return await db.$transaction(async (tx) => {
      const { count } = await tx.agencyInvitation.updateMany({ where: { id: invitation.id, acceptedAt: null }, data: { acceptedAt: new Date() } });
      if (count === 0) throw notFound();
      const membership = await tx.agencyMembership.create({ data: { agencyId, userId: actor.userId, role, invitedById: invitation.invitedById }, select: { id: true } });
      await acceptProviderTerms(tx, actor.userId);
      await writeAudit(tx, { actorId: actor.userId, action: "agency.member_joined", recordType: "AgencyMembership", recordId: membership.id, details: { agencyId, role } });
      return { agencyId };
    });
  } catch (error) {
    if (isDuplicate(error)) throw conflict("You are already a member of this agency.");
    throw error;
  }
}

export async function changeMember(actor: MaybeActor, agencyId: string, membershipId: string, change: z.infer<typeof memberChangeSchema>) {
  if (!actor || !canViewAgencyWorkspace(actor, agencyId)) throw notFound();
  return db.$transaction(async (tx) => {
    const member = await tx.agencyMembership.findFirst({ where: { id: membershipId, agencyId, status: "ACTIVE" }, select: { userId: true, role: true } });
    if (!member) throw notFound();
    const may = (role: AgencyRole) => canManageMember(actor, agencyId, role);
    if (!may(member.role) || ("role" in change && !may(change.role))) throw forbidden("You cannot change this member.");

    if ("role" in change) {
      await tx.agencyMembership.update({ where: { id: membershipId }, data: { role: change.role } });
      await writeAudit(tx, { actorId: actor.userId, action: "agency.role_changed", recordType: "AgencyMembership", recordId: membershipId, details: { from: member.role, to: change.role } });
      return { ok: true };
    }

    const heir = await tx.agencyMembership.findFirst({
      where: { agencyId, userId: change.reassignToUserId, status: "ACTIVE", NOT: { userId: member.userId } }, select: { userId: true },
    });
    if (!heir) throw conflict("Choose an active member to take over the listings.");
    await tx.agencyMembership.update({ where: { id: membershipId }, data: { status: "DEACTIVATED", endedAt: new Date() } });
    const from = member.userId, to = heir.userId;
    const listings = await tx.property.updateMany({ where: { agencyId, assignedAgentId: from }, data: { assignedAgentId: to } });
    await tx.enquiry.updateMany({ where: { responsibleProviderId: from, property: { agencyId } }, data: { responsibleProviderId: to } });
    await tx.viewing.updateMany({ where: { responsibleProviderId: from, property: { agencyId } }, data: { responsibleProviderId: to } });
    await writeAudit(tx, { actorId: actor.userId, action: "agency.member_deactivated", recordType: "AgencyMembership", recordId: membershipId, details: { reassignedTo: to, listings: listings.count } });
    return { ok: true };
  });
}

/** The public profile. No member names, emails or registration details. */
export async function getPublicAgency(slug: string) {
  const agency = await db.agency.findFirst({ where: { slug, status: "ACTIVE" }, select: { id: true, name: true, certificateNumber: true } });
  if (!agency) throw notFound();
  return { name: agency.name, certificateProvided: Boolean(agency.certificateNumber), listings: await listPublished({ agencyId: agency.id }) };
}
