import { z } from "zod";
import { CATEGORIES, PROPERTY_TYPES } from "./listing";

export const SORTS = { newest: "Newest first", "price-low": "Lowest price", "price-high": "Highest price" } as const;
export const PAGE_SIZE = 24;

/** Search addresses are shared and edited by hand, so a value that makes no sense is ignored, not refused. */
const optional = <T extends z.ZodType>(schema: T) => schema.optional().catch(undefined);
const money = z.string().transform((s) => Number(s.replace(/[\sR,]/gi, "") || NaN)).pipe(z.number().positive().max(9_999_999_999));
const atLeast = z.coerce.number().int().min(1).max(20);

const searchSchema = z.object({
  q: optional(z.string().trim().min(1).transform((s) => s.slice(0, 80))),
  category: optional(z.enum(CATEGORIES)),
  type: optional(z.enum(PROPERTY_TYPES)),
  min: optional(money), max: optional(money),
  beds: optional(atLeast), baths: optional(atLeast), parking: optional(atLeast),
  sort: z.enum(["newest", "price-low", "price-high"]).catch("newest"),
  page: z.coerce.number().int().min(1).max(10_000).catch(1),
  size: z.coerce.number().int().min(1).max(60).catch(PAGE_SIZE),
}).transform((f) => (f.min && f.max && f.min > f.max ? { ...f, min: f.max, max: f.min } : f));
export type SearchFilters = z.infer<typeof searchSchema>;

export function readSearch(params: Record<string, string | string[] | undefined>): SearchFilters {
  return searchSchema.parse(Object.fromEntries(Object.entries(params).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v])));
}

/** The page address for these filters, without the ones that are switched off (SRCH-3). */
export function searchHref(filters: Partial<SearchFilters>, change: Partial<SearchFilters> = {}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...filters, ...change })) {
    if (value === undefined || (key === "sort" && value === "newest") || (key === "page" && value === 1) || (key === "size" && value === PAGE_SIZE)) continue;
    query.set(key, String(value));
  }
  return `/search${query.size ? `?${query}` : ""}`;
}
