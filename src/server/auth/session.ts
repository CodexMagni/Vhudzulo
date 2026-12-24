import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { Actor } from "@/server/policies";
import { hasCurrentConsent } from "@/server/services/consent";
import { auth } from "./index";
import { loadActor } from "./actor";

/** The signed-in person for this request, or null for a guest. */
export const getActor = cache(async () => (await load()).actor);

/** Both questions at once, because an online database can be far away. */
const load = cache(async () => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { actor: null, consented: false };
  const [actor, consented] = await Promise.all([loadActor(session.user.id), hasCurrentConsent(session.user.id)]);
  return { actor, consented };
});

/** For pages: sends guests to log in, and anyone without current consent to accept it. */
export async function requireActor(returnTo: string): Promise<Actor> {
  const { actor, consented } = await load();
  if (!actor) redirect(`/login?next=${encodeURIComponent(returnTo)}`);
  if (!consented) redirect("/accept-terms");
  return actor;
}
