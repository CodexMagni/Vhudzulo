import { closeSchema } from "@/lib/validation/moderation";
import { handler, readBody } from "@/server/http/handler";
import { uuid } from "@/server/http/params";
import { closeListing } from "@/server/services/listings";

export const POST = handler<{ id: string }>(async ({ actor, params, request }) => closeListing(actor, uuid(params.id), (await readBody(request, closeSchema)).outcome));
