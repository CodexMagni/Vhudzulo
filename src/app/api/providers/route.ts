import { providerSchema } from "@/lib/validation/provider";
import { signedOut } from "@/server/errors";
import { handler, readBody } from "@/server/http/handler";
import { becomeProvider } from "@/server/services/providers";

export const POST = handler(async ({ actor, request }) => {
  if (!actor) throw signedOut();
  return becomeProvider(actor, await readBody(request, providerSchema));
});
