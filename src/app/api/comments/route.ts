import { commentSchema } from "@/lib/validation/community";
import { signedOut } from "@/server/errors";
import { handler, readBody } from "@/server/http/handler";
import { createComment } from "@/server/services/community";

export const POST = handler(async ({ actor, request }) => {
  if (!actor) throw signedOut();
  return createComment(actor, await readBody(request, commentSchema));
});
