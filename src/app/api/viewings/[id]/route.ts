import { viewingChangeSchema } from "@/lib/validation/contact";
import { handler, readBody } from "@/server/http/handler";
import { uuid } from "@/server/http/params";
import { changeViewing } from "@/server/services/viewings";

export const PATCH = handler<{ id: string }>(async ({ actor, params, request }) => changeViewing(actor, uuid(params.id), await readBody(request, viewingChangeSchema)));
