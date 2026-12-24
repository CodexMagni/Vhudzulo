import { agencyUpdateSchema } from "@/lib/validation/provider";
import { handler, readBody } from "@/server/http/handler";
import { uuid } from "@/server/http/params";
import { updateAgency } from "@/server/services/agencies";

export const PATCH = handler<{ id: string }>(async ({ actor, request, params }) =>
  updateAgency(actor, uuid(params.id), await readBody(request, agencyUpdateSchema)));
