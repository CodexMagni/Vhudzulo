import { prismaAdapter } from "@better-auth/prisma-adapter";
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { twoFactor } from "better-auth/plugins";
import { LEGAL_VERSIONS } from "@/lib/legal";
import { nameSchema, passwordSchema } from "@/lib/validation/account";
import { db } from "@/server/db";
import { sendPasswordReset, sendVerification } from "@/server/jobs/email";
import { recordConsent } from "@/server/services/consent";

const refuse = (message: string, code: string) => new APIError("BAD_REQUEST", { message, code });

const refuseBadPassword = (password: unknown) => {
  const result = passwordSchema.safeParse(password);
  if (!result.success) throw refuse(result.error.issues[0]!.message, "WEAK_PASSWORD");
};

export const auth = betterAuth({
  appName: "Vhudzulo",
  database: prismaAdapter(db, { provider: "postgresql", transaction: true }),
  user: {
    additionalFields: {
      // input: false means the browser can never set it.
      status: { type: "string", input: false, defaultValue: "ACTIVE" },
      marketingEmails: { type: "boolean", input: true, required: false, defaultValue: false },
    },
  },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength: 10,
    maxPasswordLength: 128,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => sendPasswordReset(user.email, url),
  },
  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
    expiresIn: 60 * 60,
    sendVerificationEmail: async ({ user, url }) => sendVerification(user.email, url),
  },
  session: { expiresIn: 60 * 60 * 24 * 14, updateAge: 60 * 60 * 24 },
  rateLimit: {
    enabled: true,
    storage: "database",
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 60, max: 8 },
      "/sign-up/email": { window: 600, max: 8 },
      "/request-password-reset": { window: 600, max: 5 },
      "/send-verification-email": { window: 600, max: 5 },
      "/two-factor/*": { window: 60, max: 8 },
    },
  },
  advanced: {
    database: { generateId: "uuid" },
    // Caddy sets this header itself, replacing anything a visitor sends.
    ipAddress: { ipAddressHeaders: ["x-forwarded-for"] },
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path === "/sign-up/email") {
        if (ctx.body?.acceptTerms !== true) {
          throw refuse("Accept the terms and privacy notice to create an account.", "CONSENT_REQUIRED");
        }
        if (ctx.body.termsVersion !== LEGAL_VERSIONS.TERMS || ctx.body.privacyVersion !== LEGAL_VERSIONS.PRIVACY) {
          throw refuse("Our terms have changed. Reload the page and read the new version.", "CONSENT_OUTDATED");
        }
        if (!nameSchema.safeParse(ctx.body.name).success) throw refuse("Enter your full name.", "INVALID_NAME");
        refuseBadPassword(ctx.body.password);
      }
      if (ctx.path === "/reset-password" || ctx.path === "/change-password") refuseBadPassword(ctx.body?.newPassword);
    }),
  },
  databaseHooks: {
    user: {
      create: {
        // If this ever fails, the person is asked to accept again at first login (see requireActor).
        after: async (user) => recordConsent(user.id),
      },
    },
    session: {
      create: {
        before: async (session) => {
          const user = await db.user.findUnique({ where: { id: session.userId }, select: { status: true } });
          if (user?.status !== "ACTIVE") {
            throw new APIError("FORBIDDEN", { message: "This account is not active.", code: "ACCOUNT_INACTIVE" });
          }
        },
      },
    },
  },
  plugins: [twoFactor({ issuer: "Vhudzulo" }), nextCookies()],
});
