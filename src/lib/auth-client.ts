"use client";
import { twoFactorClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({ plugins: [twoFactorClient()] });

export function authMessage(error: { status: number; message?: string } | null, fallback = "Something went wrong. Try again.") {
  if (!error) return "";
  if (error.status === 429) return "Too many attempts. Wait a minute, then try again.";
  return error.message || fallback;
}
