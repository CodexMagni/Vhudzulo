import { appealSchema } from "@/lib/validation/community";
import { signedOut } from "@/server/errors";
import { handler, readBody } from "@/server/http/handler";
import { uuid } from "@/server/http/params";
import { appealDecision } from "@/server/services/reports";

export const POST = handler<{ id: string }>(async ({ actor, params, request }) => {
  if (!actor) throw signedOut();
  return appealDecision(actor, uuid(params.id), await readBody(request, appealSchema));
});
