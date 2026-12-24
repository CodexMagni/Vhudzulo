import { invitationSchema } from "@/lib/validation/provider";
import { handler, readBody } from "@/server/http/handler";
import { uuid } from "@/server/http/params";
import { inviteMember } from "@/server/services/agencies";

export const POST = handler<{ id: string }>(async ({ actor, request, params }) =>
  inviteMember(actor, uuid(params.id), await readBody(request, invitationSchema)));
