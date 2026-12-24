/** Saved homes (FAV-1). */
import { db } from "@/server/db";
import { notFound, signedOut } from "@/server/errors";
import type { MaybeActor } from "@/server/policies";
import { cardFields, parseReference, PUBLIC, toCard } from "./properties";

const PAGE = 24;

export async function saveFavourite(actor: MaybeActor, ref: string) {
  if (!actor) throw signedOut();
  const number = parseReference(ref);
  const listing = number === null ? null : await db.property.findFirst({ where: { number, ...PUBLIC }, select: { id: true } });
  if (!listing) throw notFound();
  await db.favourite.createMany({ data: [{ userId: actor.userId, propertyId: listing.id }], skipDuplicates: true });
  return { saved: true };
}

/** Works for listings that are no longer public, so a saved home can always be removed. */
export async function removeFavourite(actor: MaybeActor, ref: string) {
  if (!actor) throw signedOut();
  const number = parseReference(ref);
  if (number !== null) await db.favourite.deleteMany({ where: { userId: actor.userId, property: { number } } });
  return { saved: false };
}

/** Which of these listings the person has saved. */
export async function getSaved(actor: MaybeActor, references: string[]) {
  if (!actor || references.length === 0) return new Set<string>();
  const numbers = references.map(parseReference).filter((n) => n !== null);
  const rows = await db.favourite.findMany({ where: { userId: actor.userId, property: { number: { in: numbers } } }, select: { property: { select: { number: true } } } });
  return new Set(rows.map((r) => `VHU-${r.property.number}`));
}

export async function listFavourites(actor: MaybeActor, page = 1) {
  if (!actor) throw signedOut();
  const where = { userId: actor.userId };
  const [total, rows] = await Promise.all([
    db.favourite.count({ where }),
    db.favourite.findMany({ where, orderBy: [{ savedAt: "desc" }, { propertyId: "asc" }], skip: (page - 1) * PAGE, take: PAGE, select: { property: { select: cardFields } } }),
  ]);
  return {
    pages: Math.max(1, Math.ceil(total / PAGE)),
    // A home that left the site shows only what the person already saw when saving it.
    rows: rows.map(({ property }) => {
      const card = toCard(property);
      return property.status === "PUBLISHED" && !property.ownerSuspended ? { available: true as const, card } : { available: false as const, reference: card.reference, suburb: card.suburb, city: card.city };
    }),
  };
}
