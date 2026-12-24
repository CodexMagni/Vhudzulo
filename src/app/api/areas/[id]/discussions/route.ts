import { discussionSchema } from "@/lib/validation/community";
import { signedOut } from "@/server/errors";
import { handler, readBody } from "@/server/http/handler";
import { createDiscussion } from "@/server/services/community";

/** The area is named by its public address, such as "rosebank-johannesburg". */
export const POST = handler<{ id: string }>(async ({ actor, params, request }) => {
  if (!actor) throw signedOut();
  return createDiscussion(actor, params.id, await readBody(request, discussionSchema));
});
