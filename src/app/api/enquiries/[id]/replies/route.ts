import { replySchema } from "@/lib/validation/contact";
import { handler, readBody } from "@/server/http/handler";
import { uuid } from "@/server/http/params";
import { replyToEnquiry } from "@/server/services/enquiries";

export const POST = handler<{ id: string }>(async ({ actor, params, request }) => replyToEnquiry(actor, uuid(params.id), await readBody(request, replySchema)));
