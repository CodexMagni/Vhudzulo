import { viewingSchema } from "@/lib/validation/contact";
import { signedOut } from "@/server/errors";
import { handler, readBody } from "@/server/http/handler";
import { requestViewing } from "@/server/services/viewings";

export const POST = handler<{ id: string }>(async ({ actor, params, request }) => {
  if (!actor) throw signedOut();
  return requestViewing(actor, params.id, await readBody(request, viewingSchema));
});
