import { reviewSchema } from "@/lib/validation/community";
import { signedOut } from "@/server/errors";
import { handler, readBody } from "@/server/http/handler";
import { createReview } from "@/server/services/community";

export const POST = handler<{ id: string }>(async ({ actor, params, request }) => {
  if (!actor) throw signedOut();
  return createReview(actor, params.id, await readBody(request, reviewSchema));
});
