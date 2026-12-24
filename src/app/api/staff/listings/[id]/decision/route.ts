import { decisionSchema } from "@/lib/validation/moderation";
import { handler, readBody } from "@/server/http/handler";
import { uuid } from "@/server/http/params";
import { decideListing } from "@/server/services/moderation";

export const POST = handler<{ id: string }>(async ({ actor, params, request }) => decideListing(actor, uuid(params.id), await readBody(request, decisionSchema)));
