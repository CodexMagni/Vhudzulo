import { z } from "zod";
import { COMMON_PASSWORDS } from "./common-passwords";

export const PASSWORD_MIN = 10;

export function isCommonPassword(password: string) {
  const plain = password.toLowerCase();
  return COMMON_PASSWORDS.has(plain) ||
    /^(.)\1+$/.test(plain) ||
    // A common password padded with digits or symbols, such as "password2026!"
    COMMON_PASSWORDS.has(plain.replace(/[\d\W_]+$/, ""));
}

export const passwordSchema = z.string()
  .min(PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters.`)
  .max(128, "Use 128 characters or fewer.")
  .refine((p) => !isCommonPassword(p), "This password is too common. Choose something harder to guess.");

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address."));
export const nameSchema = z.string().trim().min(2, "Enter your full name.").max(80, "Use 80 characters or fewer.");

export const registerSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
  acceptTerms: z.boolean().refine((v) => v, "Accept the terms and privacy notice to create an account."),
  marketingEmails: z.boolean(),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password."),
});

export const resetSchema = z.object({ password: passwordSchema, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "The passwords do not match." });

export const profileSchema = z.object({
  name: nameSchema,
  phone: z.string().trim().regex(/^(\+27|0)[\d ]{9,12}$/, "Enter a South African number, such as 082 123 4567.")
    .or(z.literal("")),
  wantsToSearch: z.boolean(),
  wantsToAdvertise: z.boolean(),
  marketingEmails: z.boolean(),
}).strict();

/** What a person who looks for a home may tell us after signing up. */
export const welcomeSchema = z.object({
  phone: profileSchema.shape.phone,
  lookingFor: z.enum(["SALE", "RENT", "DEVELOPMENT"]).nullable(),
  lookingInId: z.uuid().nullable(),
}).strict();

export type ProfileInput = z.infer<typeof profileSchema>;
