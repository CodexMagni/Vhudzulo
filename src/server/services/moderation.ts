/** The review queue and moderators' decisions (MOD-1). */
import type { ListingStatus } from "@/generated/prisma/enums";
import type { DecisionInput } from "@/lib/validation/moderation";
import { db } from "@/server/db";
import { conflict, forbidden, notFound } from "@/server/errors";
import { notify } from "@/server/jobs/notify";
import { canDecideListing, canReadReviewQueue, canViewListing, type MaybeActor } from "@/server/policies";
import { writeAudit } from "./audit";
import { responsiblePerson } from "./contact";
import { getListing, parseReference, reference } from "./properties";

/** How long a listing stays published (section 11 of the System Documentation). */
const PUBLISHED_FOR = 60 * 86_400_000;

type Decision = DecisionInput["decision"];
const PATHS: Record<Decision, { from: ListingStatus; to: ListingStatus }> = {
  APPROVED: { from: "PENDING_REVIEW", to: "PUBLISHED" },
  CHANGES_REQUESTED: { from: "PENDING_REVIEW", to: "CHANGES_REQUESTED" },
  REJECTED: { from: "PENDING_REVIEW", to: "REJECTED" },
  SUSPENDED: { from: "PUBLISHED", to: "SUSPENDED" },
  RESTORED: { from: "SUSPENDED", to: "PUBLISHED" },
};
const decisionsFrom = (status: ListingStatus) => (Object.keys(PATHS) as Decision[]).filter((d) => PATHS[d].from === status);

const NEWS: Record<Decision, string> = {
  APPROVED: "has been approved and is now public",
  CHANGES_REQUESTED: "needs some changes before it can be published",
  REJECTED: "was not approved",
  SUSPENDED: "has been suspended and is no longer public",
  RESTORED: "is public again",
};

export const QUEUES = ["PENDING_REVIEW", "PUBLISHED", "SUSPENDED"] as const;

export async function getReviewQueue(actor: MaybeActor, { status = "PENDING_REVIEW" as (typeof QUEUES)[number], page = 1 } = {}) {
  if (!canReadReviewQueue(actor)) throw notFound();
  const size = 24;
  const [total, listings] = await Promise.all([
    db.property.count({ where: { status } }),
    db.property.findMany({
      // The longest wait comes first, because each listing should be reviewed within a working day.
      where: { status }, orderBy: [{ updatedAt: status === "PENDING_REVIEW" ? "asc" : "desc" }, { id: "asc" }], skip: (page - 1) * size, take: size,
      select: {
        id: true, number: true, title: true, category: true, updatedAt: true,
        suburb: { select: { name: true, city: { select: { name: true } } } },
        agency: { select: { name: true } }, providerProfile: { select: { displayName: true } },
      },
    }),
  ]);
  return { listings, total, pages: Math.max(1, Math.ceil(total / size)) };
}

export async function getReview(actor: MaybeActor, ref: string) {
  const number = parseReference(ref);
  if (!canReadReviewQueue(actor) || number === null) throw notFound();
  const [listing, row] = await Promise.all([
    getListing(actor, ref),
    db.property.findUniqueOrThrow({
      where: { number },
      include: { agency: { select: { certificateExpiry: true } }, decisions: { orderBy: { decidedAt: "desc" }, select: { id: true, decision: true, reason: true, decidedAt: true, moderator: { select: { name: true } } } } },
    }),
  ]);
  const mayDecide = canDecideListing(actor, row);
  return {
    listing, id: row.id, basedOn: row.updatedAt.toISOString(), publishedBefore: row.publishedAt, certificateExpiry: row.agency?.certificateExpiry ?? null,
    history: row.decisions, conflict: !mayDecide, options: mayDecide ? decisionsFrom(row.status) : [],
  };
}

export async function decideListing(actor: MaybeActor, id: string, { decision, reason, basedOn }: DecisionInput) {
  const { to, provider, number, title } = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 FROM "Property" WHERE "id" = ${id}::uuid FOR UPDATE`;
    const row = await tx.property.findUnique({ where: { id } });
    if (!actor || !row || !canViewListing(actor, row)) throw notFound();
    if (!canDecideListing(actor, row)) {
      throw forbidden(canReadReviewQueue(actor) ? "You are linked to this listing, so another moderator must decide." : "Only a listing moderator can decide this.");
    }
    const { from, to } = PATHS[decision];
    if (row.status !== from) throw conflict("This listing has already been decided or changed. Reload the page.");
    if (row.updatedAt.toISOString() !== new Date(basedOn).toISOString()) throw conflict("The listing was edited after you opened it. Reload the page and look again.");

    // A listing that comes back after an edit keeps its first date, so editing never moves it to the top of the results.
    const now = new Date();
    const current = row.publishedAt !== null && row.expiresAt !== null && row.expiresAt > now;
    const dates = to === "PUBLISHED" && !current ? { publishedAt: now, expiresAt: new Date(now.getTime() + PUBLISHED_FOR) } : {};
    await tx.property.update({ where: { id }, data: { status: to, ...dates } });
    await tx.listingDecision.create({ data: { propertyId: id, moderatorId: actor.userId, decision, reason } });
    await writeAudit(tx, { actorId: actor.userId, action: `listing.${decision.toLowerCase()}`, recordType: "Property", recordId: id, details: { from, to } });
    return { to, provider: await responsiblePerson(tx, row), number: row.number, title: row.title };
  });
  if (provider) {
    await notify(provider, {
      subject: `${title}: listing review`,
      intro: `Your listing “${title}” (${reference(number)}) ${NEWS[decision]}. The moderator's reason is on the listing page.`,
      label: "View listing", path: `/provide/listings/${id}`,
    });
  }
  return { status: to };
}
