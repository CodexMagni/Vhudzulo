/** What enquiries and viewings share: who receives them, who may see them, and limits on sending. */
import type { Prisma, Property } from "@/generated/prisma/client";
import type { Side } from "@/lib/viewings";
import { db, type Tx } from "@/server/db";
import { conflict, forbidden, notFound, signedOut, tooMany } from "@/server/errors";
import { canActAsProvider, canContactProvider, isPublic, type Actor, type ConversationFacts, type MaybeActor } from "@/server/policies";
import { parseReference } from "./properties";

export const PAGE = 24;
const HOURLY_LIMIT = 10;

/** The assigned agent while they are a member, otherwise the agency's owner. For a private listing, its provider. */
export async function responsiblePerson(tx: Tx, listing: Pick<Property, "agencyId" | "assignedAgentId" | "providerProfileId">) {
  if (listing.providerProfileId) {
    return (await tx.providerProfile.findUniqueOrThrow({ where: { id: listing.providerProfileId }, select: { userId: true } })).userId;
  }
  const members = await tx.agencyMembership.findMany({
    where: { agencyId: listing.agencyId!, status: "ACTIVE", user: { status: "ACTIVE" }, OR: [{ role: "OWNER" }, ...(listing.assignedAgentId ? [{ userId: listing.assignedAgentId }] : [])] },
    select: { userId: true },
  });
  return (members.find((m) => m.userId === listing.assignedAgentId) ?? members[0])?.userId ?? null;
}

/** Checks that this person may contact this listing's provider, and finds that provider. */
export async function openContact(tx: Tx, actor: MaybeActor, ref: string) {
  if (!actor) throw signedOut();
  const number = parseReference(ref);
  const listing = number === null ? null : await tx.property.findUnique({ where: { number } });
  if (!listing || !isPublic(listing)) throw notFound();
  if (!canContactProvider(actor, listing)) throw forbidden("You manage this listing, so you cannot contact yourself about it.");
  const providerId = await responsiblePerson(tx, listing);
  if (!providerId) throw conflict("This provider cannot receive messages right now.");
  return { seeker: actor, listing, providerId };
}

export async function limitSending(count: (since: Date) => Promise<number>, max = HOURLY_LIMIT) {
  if ((await count(new Date(Date.now() - 3_600_000))) >= max) throw tooMany();
}

/** Which side of a conversation this person is on. Null means the record must stay hidden. */
export function sideOf(actor: Actor, c: ConversationFacts): Side | null {
  if (c.seekerId === actor.userId) return "seeker";
  return canActAsProvider(actor, c) ? "provider" : null;
}

/** The same rule as canActAsProvider, for lists. */
export function receivedBy(actor: Actor) {
  const agencies = (manages: boolean) => actor.memberships.filter((m) => (m.role !== "AGENT") === manages).map((m) => m.agencyId);
  return {
    NOT: { seekerId: actor.userId },
    OR: [
      { property: { providerProfileId: { in: actor.providers.map((p) => p.id) } } },
      { property: { agencyId: { in: agencies(true) } } },
      { property: { agencyId: { in: agencies(false) } }, responsibleProviderId: actor.userId },
    ],
  } satisfies Prisma.EnquiryWhereInput & Prisma.ViewingWhereInput;
}
export const mine = (actor: Actor, side: Side) => (side === "seeker" ? { seekerId: actor.userId } : receivedBy(actor));

/** What is waiting for this person as a provider, for the dashboard. */
export async function countWaiting(actor: Actor) {
  if (actor.providers.length === 0 && actor.memberships.length === 0) return { enquiries: 0, viewings: 0 };
  const [enquiries, viewings] = await Promise.all([
    db.enquiry.count({ where: { ...receivedBy(actor), status: "OPEN" } }),
    db.viewing.count({ where: { ...receivedBy(actor), status: "REQUESTED" } }),
  ]);
  return { enquiries, viewings };
}

export const about = { select: { number: true, title: true, status: true, ownerSuspended: true, createdById: true, assignedAgentId: true, agencyId: true, providerProfileId: true, suburb: { select: { name: true } }, agency: { select: { name: true } }, providerProfile: { select: { displayName: true } } } } satisfies Prisma.PropertyDefaultArgs;
type About = Prisma.PropertyGetPayload<typeof about>;

/** What each side sees of the listing and of the other person: a name, never an email address or phone number. */
export const summary = (p: About, side: Side, names: { seeker: string; provider: string }) => ({
  reference: `VHU-${p.number}`, title: p.title, suburb: p.suburb.name, isPublic: isPublic(p),
  with: side === "provider" ? names.seeker : p.agency ? `${names.provider}, ${p.agency.name}` : p.providerProfile!.displayName,
});
