import { z } from "zod";
import { LEGAL_VERSIONS } from "@/lib/legal";
import { AppError } from "@/server/errors";
import { handler, readBody } from "@/server/http/handler";
import { recordConsent } from "@/server/services/consent";

const schema = z.object({
  accept: z.literal(true, "Tick the box to continue."),
  terms: z.literal(LEGAL_VERSIONS.TERMS, "The terms have changed. Reload the page."),
  privacy: z.literal(LEGAL_VERSIONS.PRIVACY, "The privacy notice has changed. Reload the page."),
});

export const POST = handler(async ({ actor, request }) => {
  if (!actor) throw new AppError("UNAUTHENTICATED", "Log in to continue.");
  await readBody(request, schema);
  await recordConsent(actor.userId);
  return { ok: true };
});
