import { certificateSchema } from "@/lib/validation/provider";
import { handler, readBody } from "@/server/http/handler";
import { uuid } from "@/server/http/params";
import { updateOwnCertificate } from "@/server/services/agencies";

export const PUT = handler<{ id: string }>(async ({ actor, request, params }) =>
  updateOwnCertificate(actor, uuid(params.id), await readBody(request, certificateSchema)));
