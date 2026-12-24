/** Homes to look at next. Simple rules that can be explained, using only what the person told us and the home itself. */
import { db } from "@/server/db";
import type { MaybeActor } from "@/server/policies";
import { cardFields, parseReference, PUBLIC, toCard } from "./properties";

const newest = { orderBy: { publishedAt: "desc" as const } };

/** The newest homes that match what a person said they look for. Empty until they have said something. */
export async function getSuggested(actor: MaybeActor) {
  if (!actor) return [];
  const { lookingFor, lookingInId } = await db.user.findUniqueOrThrow({ where: { id: actor.userId }, select: { lookingFor: true, lookingInId: true } });
  if (!lookingFor && !lookingInId) return [];
  const rows = await db.property.findMany({
    where: { ...PUBLIC, createdById: { not: actor.userId }, category: lookingFor ?? undefined, suburb: lookingInId ? { city: { provinceId: lookingInId } } : undefined },
    ...newest, take: 6, select: cardFields,
  });
  return rows.map(toCard);
}

/** Up to four public homes like this one: same province and purpose, then the closest in place, type and price. */
export async function getSimilar(ref: string) {
  const number = parseReference(ref);
  const home = number === null ? null : await db.property.findUnique({ where: { number }, select: { id: true, category: true, type: true, price: true, rentalPeriod: true, suburbId: true, suburb: { select: { cityId: true, city: { select: { provinceId: true } } } } } });
  if (!home) return [];
  const rows = await db.property.findMany({
    where: { ...PUBLIC, id: { not: home.id }, category: home.category, suburb: { city: { provinceId: home.suburb.city.provinceId } } },
    ...newest, take: 60, select: { ...cardFields, suburbId: true, suburb: { select: { ...cardFields.suburb.select, cityId: true } } },
  });
  const price = home.price.toNumber();
  const score = (r: (typeof rows)[number]) =>
    (r.suburbId === home.suburbId ? 2 : 0) + (r.suburb.cityId === home.suburb.cityId ? 2 : 0) + (r.type === home.type ? 1 : 0) +
    (r.rentalPeriod === home.rentalPeriod && Math.abs(r.price.toNumber() - price) <= price * 0.3 ? 2 : 0);
  return rows.map((r) => ({ r, points: score(r) })).sort((a, b) => b.points - a.points).slice(0, 4).map(({ r }) => toCard(r));
}
