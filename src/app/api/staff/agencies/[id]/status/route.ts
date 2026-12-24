import { accountStatusSchema } from "@/lib/validation/community";
import { notFound } from "@/server/errors";
import { handler, readBody } from "@/server/http/handler";
import { uuid } from "@/server/http/params";
import { canManageUsers } from "@/server/policies";
import { setAgencyStatus } from "@/server/services/admin";

export const PUT = handler<{ id: string }>(async ({ actor, params, request }) => {
  if (!canManageUsers(actor)) throw notFound();
  return setAgencyStatus(actor, uuid(params.id), await readBody(request, accountStatusSchema));
});
