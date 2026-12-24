/** Suspending accounts and agencies, and reading audit records (ADM-1, ADM-2). */
import type { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import type { accountStatusSchema } from "@/lib/validation/community";
import { db } from "@/server/db";
import { conflict, forbidden, notFound } from "@/server/errors";
import { notify } from "@/server/jobs/notify";
import { canChangeUserStatus, canManageAgencies, canManageUsers, canReadAudit, canViewAgencies, type MaybeActor } from "@/server/policies";
import { recordAccess, writeAudit } from "./audit";
import { PUBLIC } from "./properties";

const PAGE = 24;
const pagesOf = (total: number) => Math.max(1, Math.ceil(total / PAGE));
type StatusChange = z.infer<typeof accountStatusSchema>;

export async function setUserStatus(actor: MaybeActor, userId: string, { suspended, reason }: StatusChange) {
  if (!actor || !canManageUsers(actor)) throw notFound();
  const status = suspended ? "SUSPENDED" as const : "ACTIVE" as const;
  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 FROM "User" WHERE "id" = ${userId}::uuid FOR UPDATE`;
    const target = await tx.user.findUnique({ where: { id: userId }, select: { status: true, staffRoles: { select: { role: true } } } });
    if (!target) throw notFound();
    if (!canChangeUserStatus(actor, { userId, staffRoles: target.staffRoles.map((r) => r.role) })) {
      throw forbidden(actor.userId === userId ? "You cannot suspend your own account." : "Only a super administrator can suspend an administrator.");
    }
    if (target.status !== (suspended ? "ACTIVE" : "SUSPENDED")) throw conflict("This account has already changed. Reload the page.");
    await tx.user.update({ where: { id: userId }, data: { status } });
    // Signs the person out everywhere, and takes their private listings off the site while they are suspended.
    if (suspended) await tx.session.deleteMany({ where: { userId } });
    await tx.property.updateMany({ where: { providerProfile: { userId } }, data: { ownerSuspended: suspended } });
    await writeAudit(tx, { actorId: actor.userId, action: suspended ? "user.suspended" : "user.restored", recordType: "User", recordId: userId, details: { reason } });
  });
  await notify(userId, {
    subject: suspended ? "Your Vhudzulo account is suspended" : "Your Vhudzulo account is active again",
    intro: suspended ? "An administrator has suspended your account. You cannot log in, and your listings are not public. Read our terms for what this means." : "An administrator has restored your account. You can log in again.",
    label: suspended ? "Read the terms" : "Log in", path: suspended ? "/legal/terms" : "/login",
  }, { evenIfSuspended: true });
  return { status };
}

export async function listAgencies(actor: MaybeActor, { query = "", page = 1 } = {}) {
  if (!canViewAgencies(actor)) throw notFound();
  const where: Prisma.AgencyWhereInput = query ? { OR: [{ name: { contains: query, mode: "insensitive" } }, { certificateNumber: { contains: query, mode: "insensitive" } }] } : {};
  const [total, agencies] = await Promise.all([
    db.agency.count({ where }),
    db.agency.findMany({
      where, orderBy: [{ createdAt: "desc" }, { id: "asc" }], skip: (page - 1) * PAGE, take: PAGE,
      select: {
        id: true, name: true, slug: true, status: true, registrationNumber: true, certificateNumber: true, certificateExpiry: true,
        memberships: { where: { status: "ACTIVE", role: "OWNER" }, select: { user: { select: { name: true } } } },
        _count: { select: { memberships: { where: { status: "ACTIVE" } }, properties: { where: PUBLIC } } },
      },
    }),
  ]);
  return {
    total, pages: pagesOf(total),
    agencies: agencies.map(({ memberships, _count, ...a }) => ({ ...a, owners: memberships.map((m) => m.user.name), members: _count.memberships, publicListings: _count.properties })),
  };
}

export async function setAgencyStatus(actor: MaybeActor, agencyId: string, { suspended, reason }: StatusChange) {
  if (!actor || !canManageAgencies(actor)) throw notFound();
  const status = suspended ? "SUSPENDED" as const : "ACTIVE" as const;
  const { name, owners } = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 FROM "Agency" WHERE "id" = ${agencyId}::uuid FOR UPDATE`;
    const agency = await tx.agency.findUnique({ where: { id: agencyId }, select: { name: true, status: true, memberships: { where: { status: "ACTIVE" }, select: { userId: true, role: true } } } });
    if (!agency) throw notFound();
    if (agency.memberships.some((m) => m.userId === actor.userId)) throw forbidden("You are a member of this agency, so another administrator must decide.");
    if (agency.status === status) throw conflict("This agency has already changed. Reload the page.");
    await tx.agency.update({ where: { id: agencyId }, data: { status } });
    await tx.property.updateMany({ where: { agencyId }, data: { ownerSuspended: suspended } });
    await writeAudit(tx, { actorId: actor.userId, action: suspended ? "agency.suspended" : "agency.restored", recordType: "Agency", recordId: agencyId, details: { reason } });
    return { name: agency.name, owners: agency.memberships.filter((m) => m.role === "OWNER").map((m) => m.userId) };
  });
  for (const owner of owners) {
    await notify(owner, {
      subject: suspended ? `${name} is suspended` : `${name} is active again`,
      intro: suspended ? `An administrator has suspended ${name}. Its listings are not public, and its members cannot use the agency area.` : `An administrator has restored ${name}. Its published listings are public again.`,
      label: "Open your dashboard", path: "/dashboard",
    });
  }
  return { status };
}

export const AUDIT_GROUPS = { listing: "Listings", user: "Accounts", staff_role: "Staff roles", agency: "Agencies", provider: "Providers", community: "Community", access: "Staff access" } as const;
export type AuditFilters = { group?: keyof typeof AUDIT_GROUPS; query?: string; from?: Date; to?: Date; page?: number };

export async function listAudit(actor: MaybeActor, { group, query = "", from, to, page = 1 }: AuditFilters = {}) {
  if (!actor || !canReadAudit(actor)) throw notFound();
  await recordAccess(actor, "access.audit", {});
  const where: Prisma.AuditLogWhereInput = {
    ...(group && { action: { startsWith: `${group}.` } }),
    ...(query && { OR: [{ recordId: query }, { actor: { name: { contains: query, mode: "insensitive" } } }, { actor: { email: { contains: query, mode: "insensitive" } } }] }),
    ...((from || to) && { createdAt: { gte: from, lt: to } }),
  };
  const [total, rows] = await Promise.all([
    db.auditLog.count({ where }),
    db.auditLog.findMany({ where, orderBy: [{ createdAt: "desc" }, { id: "asc" }], skip: (page - 1) * PAGE, take: PAGE, select: { id: true, action: true, recordType: true, recordId: true, details: true, createdAt: true, actor: { select: { name: true } } } }),
  ]);
  return {
    total, pages: pagesOf(total),
    records: rows.map(({ actor: person, details, ...r }) => ({ ...r, by: person?.name ?? "The system", details: Object.entries(details as Record<string, unknown>).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)] as const) })),
  };
}
