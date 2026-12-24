import { z } from "zod";

export const CATEGORIES = ["SALE", "RENT", "DEVELOPMENT"] as const;
export const PROPERTY_TYPES = ["HOUSE", "APARTMENT", "TOWNHOUSE", "VILLA", "COTTAGE", "LAND", "FARM", "COMMERCIAL"] as const;
export const RENTAL_PERIODS = ["MONTH", "WEEK", "DAY"] as const;
/** Homes must say how many bedrooms and bathrooms they have. */
export const HOME_TYPES: readonly string[] = ["HOUSE", "APARTMENT", "TOWNHOUSE", "VILLA", "COTTAGE"];

export const MAX_PHOTOS = 20;
export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const MIN_DESCRIPTION = 40;

const whole = (max: number, min = 0) => z.number("Enter a number.").int("Use a whole number.").min(min, `Enter ${min} or more.`).max(max, `Enter ${max} or less.`).nullable();

const basics = {
  title: z.string().trim().min(5, "Use at least 5 characters.").max(100, "Use 100 characters or fewer."),
  category: z.enum(CATEGORIES),
  type: z.enum(PROPERTY_TYPES),
  suburbId: z.uuid("Choose a suburb."),
  price: z.number("Enter the price in rand.").positive("Enter a price above zero.").max(9_999_999_999, "This price is too high.").multipleOf(0.01, "Use at most two decimals."),
  rentalPeriod: z.enum(RENTAL_PERIODS).nullable(),
};
const periodMatches = (v: { category: string; rentalPeriod: string | null }) => (v.category === "RENT") === (v.rentalPeriod !== null);
const periodProblem = { path: ["rentalPeriod"], message: "Choose how often rent is paid. Only rentals have a rental period." };

/** What is needed to start a draft. Everything else can wait. */
export const newListingSchema = z.object({
  ...basics,
  owner: z.union([z.object({ agencyId: z.uuid() }).strict(), z.object({ providerProfileId: z.uuid() }).strict()], "Choose who is advertising."),
}).strict().refine(periodMatches, periodProblem);
export type NewListingInput = z.infer<typeof newListingSchema>;

export const listingSchema = z.object({
  ...basics,
  description: z.string().trim().max(5000, "Use 5000 characters or fewer."),
  negotiable: z.boolean(),
  bedrooms: whole(50),
  bathrooms: z.number("Enter a number.").min(0, "Enter 0 or more.").max(50, "Enter 50 or less.").multipleOf(0.5, "Use whole or half bathrooms, such as 2.5.").nullable(),
  parking: whole(100),
  floorArea: whole(1_000_000, 1),
  landArea: whole(1_000_000_000, 1),
  privateAddress: z.string().trim().max(200, "Use 200 characters or fewer."),
  showAddress: z.boolean(),
  videoUrl: z.url({ protocol: /^https$/, hostname: z.regexes.domain, error: "Enter a full address that starts with https://" }).max(300).or(z.literal("")),
  featureIds: z.array(z.uuid()).max(40),
  assignedAgentId: z.uuid().nullable(),
}).strict()
  .refine(periodMatches, periodProblem)
  .refine((v) => !v.showAddress || v.privateAddress !== "", { path: ["privateAddress"], message: "Enter the address, or keep it private." });
export type ListingInput = z.infer<typeof listingSchema>;

export const mediaOrderSchema = z.object({
  photos: z.array(z.object({ id: z.uuid(), altText: z.string().trim().max(160, "Use 160 characters or fewer.") }).strict()).max(MAX_PHOTOS),
  coverId: z.uuid(),
}).strict();
