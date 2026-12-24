import { reportSchema } from "@/lib/validation/community";
import { signedOut } from "@/server/errors";
import { handler, readBody } from "@/server/http/handler";
import { reportContent } from "@/server/services/reports";

export const POST = handler(async ({ actor, request }) => {
  if (!actor) throw signedOut();
  return reportContent(actor, await readBody(request, reportSchema));
});
