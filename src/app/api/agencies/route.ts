import { agencySchema } from "@/lib/validation/provider";
import { signedOut } from "@/server/errors";
import { handler, readBody } from "@/server/http/handler";
import { createAgency } from "@/server/services/agencies";

export const POST = handler(async ({ actor, request }) => {
  if (!actor) throw signedOut();
  return createAgency(actor, await readBody(request, agencySchema));
});
