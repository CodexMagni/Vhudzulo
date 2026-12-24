import { handler } from "@/server/http/handler";
import { uuid } from "@/server/http/params";
import { cancelInvitation } from "@/server/services/agencies";

export const DELETE = handler<{ id: string; invitationId: string }>(async ({ actor, params }) =>
  cancelInvitation(actor, uuid(params.id), uuid(params.invitationId)));
