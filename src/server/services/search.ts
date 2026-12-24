/** Public search (SRCH-1 to SRCH-4). Only published listings can ever be returned. */
import { Prisma } from "@/generated/prisma/client";
import type { SearchFilters } from "@/lib/validation/search";
import { db } from "@/server/db";
import { getCards, parseReference } from "./properties";

const FILLER = new Set(["a", "an", "and", "at", "by", "buy", "for", "from", "in", "is", "near", "of", "on", "or", "rent", "sale", "the", "to", "with"]);
const TYPE_WORDS: Record<string, string> = {
  house: "HOUSE", home: "HOUSE", apartment: "APARTMENT", flat: "APARTMENT", townhouse: "TOWNHOUSE", villa: "VILLA", cottage: "COTTAGE",
  land: "LAND", plot: "LAND", stand: "LAND", farm: "FARM", commercial: "COMMERCIAL", office: "COMMERCIAL",
};

/** Measured on our place names: real misspellings such as "Rosbank" score 0.5 or more, different words such as "parking" and "Park" less. */
const CLOSE = 0.5;

/** Letters and digits only, so nothing typed can act as a search pattern. */
function wordsOf(query: string) {
  return (query.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => w.length > 1 && !FILLER.has(w)).slice(0, 6);
}

/** Suburbs whose own, city's or province's name matches the word. Close spellings count only when nothing matches exactly. */
async function suburbsMatching(word: string) {
  const like = `%${word}%`;
  const rows = await db.$queryRaw<{ id: string; exact: boolean }[]>`
    SELECT s."id", bool_or(n.name ILIKE ${like}) AS exact
    FROM "Suburb" s JOIN "City" c ON c."id" = s."cityId" JOIN "Province" p ON p."id" = c."provinceId"
    CROSS JOIN LATERAL unnest(ARRAY[s."name", c."name", p."name"] || s."altNames" || c."altNames") AS n(name)
    WHERE n.name ILIKE ${like} OR (${word.length > 3} AND strict_word_similarity(${word}, n.name) >= ${CLOSE})
    GROUP BY s."id"`;
  const exact = rows.filter((r) => r.exact);
  return { ids: (exact.length ? exact : rows).map((r) => r.id), exact: exact.length > 0 };
}

/** Every word has to match something: the place, the type, the title or the description. */
async function matchWord(word: string) {
  const places = await suburbsMatching(word);
  const type = TYPE_WORDS[word] ?? TYPE_WORDS[word.replace(/s$/, "")];
  return Prisma.sql`(${Prisma.join([
    Prisma.sql`p."title" ILIKE ${`%${word}%`}`,
    Prisma.sql`to_tsvector('english', p."title" || ' ' || p."description") @@ plainto_tsquery('english', ${word})`,
    ...(places.ids.length ? [Prisma.sql`p."suburbId" = ANY(${places.ids}::uuid[])`] : []),
    ...(type ? [Prisma.sql`p."type" = ${type}::"PropertyType"`] : []),
    ...(!places.exact && word.length > 3 ? [Prisma.sql`strict_word_similarity(${word}, p."title") >= ${CLOSE}`] : []),
  ], " OR ")})`;
}

const ORDER = {
  newest: Prisma.sql`p."publishedAt" DESC NULLS LAST, p."number" DESC`,
  "price-low": Prisma.sql`p."price" ASC, p."number" DESC`,
  "price-high": Prisma.sql`p."price" DESC, p."number" DESC`,
};

export async function searchListings(f: SearchFilters) {
  const number = f.q ? parseReference(f.q) : null;
  const words = f.q && number === null ? await Promise.all(wordsOf(f.q).map(matchWord)) : [];
  const where = Prisma.join([
    Prisma.sql`p."status" = 'PUBLISHED' AND NOT p."ownerSuspended"`,
    ...words,
    ...(number !== null ? [Prisma.sql`p."number" = ${number}`] : []),
    ...(f.category ? [Prisma.sql`p."category" = ${f.category}::"ListingCategory"`] : []),
    ...(f.type ? [Prisma.sql`p."type" = ${f.type}::"PropertyType"`] : []),
    ...(f.min ? [Prisma.sql`p."price" >= ${f.min}::numeric`] : []),
    ...(f.max ? [Prisma.sql`p."price" <= ${f.max}::numeric`] : []),
    ...(f.beds ? [Prisma.sql`p."bedrooms" >= ${f.beds}`] : []),
    ...(f.baths ? [Prisma.sql`p."bathrooms" >= ${f.baths}`] : []),
    ...(f.parking ? [Prisma.sql`p."parking" >= ${f.parking}`] : []),
  ], " AND ");

  const [[counted], rows] = await Promise.all([
    db.$queryRaw<{ total: number }[]>`SELECT count(*)::int AS total FROM "Property" p WHERE ${where}`,
    db.$queryRaw<{ id: string }[]>`SELECT p."id" FROM "Property" p WHERE ${where} ORDER BY ${ORDER[f.sort]} LIMIT ${f.size} OFFSET ${(f.page - 1) * f.size}`,
  ]);
  const total = counted!.total;
  return { listings: await getCards(rows.map((r) => r.id)), total, page: f.page, pages: Math.max(1, Math.ceil(total / f.size)) };
}
