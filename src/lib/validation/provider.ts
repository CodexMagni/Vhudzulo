import { z } from "zod";
import { LEGAL_VERSIONS } from "@/lib/legal";
import { emailSchema } from "./account";

const text = (max: number, tooLong = `Use ${max} characters or fewer.`) => z.string().trim().max(max, tooLong);

export const phoneSchema = z.string().trim()
  .regex(/^(\+27|0)[\d ]{9,12}$/, "Enter a South African number, such as 082 123 4567.").or(z.literal(""));

const providerTerms = {
  acceptTerms: z.boolean().refine((v) => v, "Accept the provider terms to continue."),
  termsVersion: z.literal(LEGAL_VERSIONS.PROVIDER_TERMS, "The provider terms have changed. Reload the page."),
};

export const PROVIDER_TYPES = ["PRIVATE_SELLER", "PRIVATE_LANDLORD", "DEVELOPER"] as const;

export const providerSchema = z.object({
  type: z.enum(PROVIDER_TYPES),
  displayName: text(80).min(2, "Enter the name people will see."),
  contactPhone: phoneSchema,
  ...providerTerms,
}).strict();

/** Today in South Africa, as YYYY-MM-DD, which also sorts and compares correctly as text. */
export const today = () => new Date(Date.now() + 2 * 3_600_000).toISOString().slice(0, 10);

const certificate = {
  certificateNumber: text(40).min(3, "Enter the certificate number."),
  certificateExpiry: z.iso.date("Enter the expiry date.").refine((d) => d >= today(), "This certificate has expired. Enter a current one."),
};
export const certificateSchema = z.object(certificate).strict();

const agencyProfile = {
  name: text(80).min(2, "Enter the agency's name."),
  registrationNumber: text(40),
  ...certificate,
};
export const agencySchema = z.object({ ...agencyProfile, ...providerTerms }).strict();
export const agencyUpdateSchema = z.object(agencyProfile).strict();

export const invitationSchema = z.object({ email: emailSchema, role: z.enum(["MANAGER", "AGENT"]) }).strict();

export const memberChangeSchema = z.union([
  z.object({ role: z.enum(["MANAGER", "AGENT"]) }).strict(),
  z.object({ deactivate: z.literal(true), reassignToUserId: z.uuid("Choose who takes over the listings.") }).strict(),
]);
