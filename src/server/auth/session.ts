import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { Actor } from "@/server/policies";
import { hasCurrentConsent } from "@/server/services/consent";
import { auth } from "./index";
import { loadActor } from "./actor";

/** The signed-in person for this request, or null for a guest. */
export const getActor = cache(async () => {
  const session = await auth.api.getSession({ headers: await headers() });
  return session ? loadActor(session.user.id) : null;
});

/** For pages: sends guests to log in, and anyone without current consent to accept it. */
export async function requireActor(returnTo: string): Promise<Actor> {
  const actor = await getActor();
  if (!actor) redirect(`/login?next=${encodeURIComponent(returnTo)}`);
  if (!(await hasCurrentConsent(actor.userId))) redirect("/accept-terms");
  return actor;
}
