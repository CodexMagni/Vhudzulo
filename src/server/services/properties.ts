import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { AppError, notFound } from "@/server/errors";
import { canContactProvider, canManageListing, canReadReviewQueue, canViewListing, isPublic, type MaybeActor } from "@/server/policies";

export const reference = (number: number) => `VHU-${number}`;

export function parseReference(value: string) {
  const match = /^VHU-(\d{1,9})$/i.exec(value);
  return match ? Number(match[1]) : null;
}

/** The database version of isPublic in the policies. */
export const PUBLIC = { status: "PUBLISHED", ownerSuspended: false } as const;

export const cardFields = {
  number: true, title: true, category: true, type: true, price: true, rentalPeriod: true, bedrooms: true,
  bathrooms: true, floorArea: true, publishedAt: true, status: true, ownerSuspended: true,
  suburb: { select: { name: true, slug: true, city: { select: { name: true } } } },
  media: { where: { isCover: true }, take: 1, select: { fileKey: true, altText: true } },
  features: { select: { feature: { select: { name: true } } } },
  reviews: { where: { status: "VISIBLE" }, select: { rating: true } },
} satisfies Prisma.PropertySelect;

type CardRow = Prisma.PropertyGetPayload<{ select: typeof cardFields }>;

/** Plain values only, so a card can be passed to the browser safely. */
export function toCard(row: CardRow) {
  return {
    reference: reference(row.number),
    title: row.title, category: row.category, type: row.type, status: row.status,
    price: row.price.toNumber(), rentalPeriod: row.rentalPeriod,
    bedrooms: row.bedrooms, bathrooms: row.bathrooms?.toNumber() ?? null, floorArea: row.floorArea,
    suburb: row.suburb.name, city: row.suburb.city.name,
    isNew: row.publishedAt !== null && Date.now() - row.publishedAt.getTime() < 14 * 86_400_000,
    photo: row.media[0] ?? null,
    tags: row.features.slice(0, 2).map((f) => f.feature.name),
    reviews: row.reviews.length, rating: row.reviews.length ? row.reviews.reduce((sum, r) => sum + r.rating, 0) / row.reviews.length : null,
  };
}
export type ListingCard = ReturnType<typeof toCard>;

/** The newest published listings, for the home page and agency profiles. Search is in search.ts. */
export async function listPublished({ agencyId, suburbId }: { agencyId?: string; suburbId?: string } = {}) {
  const rows = await db.property.findMany({ where: { ...PUBLIC, agencyId, suburbId }, orderBy: { publishedAt: "desc" }, take: 12, select: cardFields });
  return rows.map(toCard);
}

/** Cards for these published listings, in the same order. */
export async function getCards(ids: string[]) {
  const rows = await db.property.findMany({ where: { id: { in: ids }, ...PUBLIC }, select: { ...cardFields, id: true } });
  const cards = new Map(rows.map((row) => [row.id, toCard(row)]));
  return ids.map((id) => cards.get(id)).filter((card) => card !== undefined);
}

export async function getListing(actor: MaybeActor, ref: string) {
  const number = parseReference(ref);
  if (number === null) throw notFound();
  const row = await db.property.findUnique({
    where: { number },
    select: {
      ...cardFields,
      id: true, description: true, videoUrl: true, parking: true, landArea: true, negotiable: true, privateAddress: true, showAddress: true,
      createdById: true, assignedAgentId: true, agencyId: true, providerProfileId: true,
      agency: { select: { name: true, slug: true, certificateNumber: true } },
      assignedAgent: { select: { name: true } },
      providerProfile: { select: { displayName: true } },
      features: { select: { feature: { select: { name: true } } } },
      media: { orderBy: [{ isCover: "desc" }, { sortOrder: "asc" }], select: { fileKey: true, altText: true } },
    },
  });
  if (!row || !canViewListing(actor, row)) throw notFound();

  const mayManage = canManageListing(actor, row);
  // Internal IDs and the hidden address are left out for everyone who does not manage the listing.
  return {
    ...toCard(row),
    description: row.description, videoUrl: row.videoUrl, parking: row.parking, landArea: row.landArea, negotiable: row.negotiable,
    address: row.showAddress || mayManage ? row.privateAddress : null,
    provider: row.agency?.name ?? row.providerProfile?.displayName ?? "",
    agencySlug: row.agency?.slug ?? null,
    agent: row.assignedAgent?.name ?? null,
    certificateProvided: Boolean(row.agency?.certificateNumber),
    features: row.features.map((f) => f.feature.name),
    photos: row.media,
    isPublic: isPublic(row), ownerSuspended: row.ownerSuspended, areaSlug: row.suburb.slug,
    editId: mayManage ? row.id : null, mayReview: canReadReviewQueue(actor), mayContact: canContactProvider(actor, row),
  };
}

/** Listings the actor may manage, using the same rule as canManageListing. */
export async function listManaged(actor: MaybeActor, agencyId?: string) {
  if (!actor) throw new AppError("UNAUTHENTICATED", "Log in to continue.");
  const rows = await db.property.findMany({
    where: agencyId
      ? { agencyId }
      : { providerProfileId: { in: actor.providers.map((p) => p.id) } },
    orderBy: { updatedAt: "desc" }, take: 60,
    select: { ...cardFields, id: true, decisions: { orderBy: { decidedAt: "desc" }, take: 1, select: { reason: true } }, createdById: true, assignedAgentId: true, agencyId: true, providerProfileId: true },
  });
  return rows.filter((row) => canManageListing(actor, row)).map((row) => ({
    ...toCard(row), id: row.id,
    reason: row.status === "CHANGES_REQUESTED" || row.status === "REJECTED" || row.status === "SUSPENDED" ? row.decisions[0]?.reason ?? null : null,
  }));
}
export type ManagedListing = Awaited<ReturnType<typeof listManaged>>[number];
