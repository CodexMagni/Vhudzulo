import { welcomeSchema } from "@/lib/validation/account";
import { signedOut } from "@/server/errors";
import { handler, readBody } from "@/server/http/handler";
import { completeWelcome } from "@/server/services/account";

export const POST = handler(async ({ actor, request }) => {
  if (!actor) throw signedOut();
  return completeWelcome(actor, await readBody(request, welcomeSchema));
});
