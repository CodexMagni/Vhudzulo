import type { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { LEGAL_VERSIONS } from "@/lib/legal";
import type { providerSchema } from "@/lib/validation/provider";
import { db, type Tx } from "@/server/db";
import { conflict, signedOut } from "@/server/errors";
import type { MaybeActor } from "@/server/policies";
import { writeAudit } from "./audit";
import { getCertificateProblems } from "./certificates";
import { countWaiting } from "./contact";

export const isDuplicate = (error: unknown) => error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";

export async function acceptProviderTerms(tx: Tx, userId: string) {
  await tx.user.updateMany({ where: { id: userId, welcomedAt: null }, data: { welcomedAt: new Date() } });
  return tx.consent.createMany({ data: [{ userId, document: "PROVIDER_TERMS", version: LEGAL_VERSIONS.PROVIDER_TERMS }], skipDuplicates: true });
}

export async function becomeProvider(actor: MaybeActor, input: z.infer<typeof providerSchema>) {
  if (!actor) throw signedOut();
  const { userId } = actor;
  try {
    return await db.$transaction(async (tx) => {
      const profile = await tx.providerProfile.create({
        data: { userId, type: input.type, displayName: input.displayName, contactPhone: input.contactPhone || null, termsAcceptedAt: new Date() },
        select: { id: true, type: true },
      });
      await acceptProviderTerms(tx, userId);
      await tx.user.update({ where: { id: userId }, data: { wantsToAdvertise: true } });
      await writeAudit(tx, { actorId: userId, action: "provider.created", recordType: "ProviderProfile", recordId: profile.id, details: { type: input.type } });
      return profile;
    });
  } catch (error) {
    if (isDuplicate(error)) throw conflict("You have already completed this step.");
    throw error;
  }
}

export type Step = { text: string; href: string; action: string };

/** What a person who advertises still has to do, for the dashboard. */
export async function getOutstandingSteps(actor: MaybeActor): Promise<Step[]> {
  if (!actor) throw signedOut();
  const steps: Step[] = [];
  const user = await db.user.findUniqueOrThrow({ where: { id: actor.userId }, select: { wantsToAdvertise: true, welcomedAt: true } });
  const provides = actor.providers.length > 0 || actor.memberships.length > 0;
  if (!user.welcomedAt && !provides) steps.push({ text: "Tell us what you are here to do.", href: "/welcome", action: "Choose" });
  else if (user.wantsToAdvertise && !provides) {
    steps.push({ text: "Tell us how you will advertise.", href: "/provide/start", action: "Get started" });
  }
  for (const m of actor.memberships) {
    const { agency, agent } = await getCertificateProblems(db, m.agencyId, actor.userId);
    if (agency && m.role === "OWNER") steps.push({ text: `${m.agencyName}: ${agency}`, href: `/agency/${m.agencyId}`, action: "Update certificate" });
    if (agent) steps.push({ text: `${m.agencyName}: ${agent}`, href: `/agency/${m.agencyId}`, action: "Add certificate" });
  }
  const waiting = await db.property.count({
    where: {
      status: "CHANGES_REQUESTED",
      OR: [{ providerProfileId: { in: actor.providers.map((p) => p.id) } }, { assignedAgentId: actor.userId, agencyId: { in: actor.memberships.map((m) => m.agencyId) } }],
    },
  });
  const { enquiries, viewings } = await countWaiting(actor);
  if (enquiries) steps.push({ text: `${enquiries === 1 ? "One enquiry is" : `${enquiries} enquiries are`} waiting for a reply.`, href: "/provide/enquiries", action: "See enquiries" });
  if (viewings) steps.push({ text: `${viewings === 1 ? "One viewing request is" : `${viewings} viewing requests are`} waiting for an answer.`, href: "/provide/viewings", action: "See viewings" });
  if (waiting) steps.push({ text: `A moderator asked for changes to ${waiting === 1 ? "one listing" : `${waiting} listings`}.`, href: "/provide/listings", action: "See listings" });
  return steps;
}
