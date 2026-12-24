import { handler } from "@/server/http/handler";
import { uuid } from "@/server/http/params";
import { removePhoto } from "@/server/services/listings";

export const DELETE = handler<{ id: string; mediaId: string }>(async ({ actor, params }) =>
  removePhoto(actor, uuid(params.id), uuid(params.mediaId)));
