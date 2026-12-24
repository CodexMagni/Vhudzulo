import { z } from "zod";
import { StaffRoleName } from "@/generated/prisma/enums";
import { notFound } from "@/server/errors";
import { handler, readBody } from "@/server/http/handler";
import { canManageUsers } from "@/server/policies";
import { setStaffRole } from "@/server/services/staff";

const schema = z.object({ role: z.enum(StaffRoleName), granted: z.boolean() });

export const PUT = handler<{ id: string }>(async ({ actor, request, params }) => {
  if (!canManageUsers(actor) || !z.uuid().safeParse(params.id).success) throw notFound();
  const { role, granted } = await readBody(request, schema);
  return setStaffRole(actor, params.id, role, granted);
});
