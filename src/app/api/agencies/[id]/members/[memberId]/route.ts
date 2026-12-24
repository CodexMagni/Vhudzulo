import { memberChangeSchema } from "@/lib/validation/provider";
import { handler, readBody } from "@/server/http/handler";
import { uuid } from "@/server/http/params";
import { changeMember } from "@/server/services/agencies";

export const PATCH = handler<{ id: string; memberId: string }>(async ({ actor, request, params }) =>
  changeMember(actor, uuid(params.id), uuid(params.memberId), await readBody(request, memberChangeSchema)));
