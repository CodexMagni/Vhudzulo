import { reportActionSchema } from "@/lib/validation/community";
import { notFound } from "@/server/errors";
import { handler, readBody } from "@/server/http/handler";
import { uuid } from "@/server/http/params";
import { reportQueues } from "@/server/policies";
import { actOnReport } from "@/server/services/reports";

export const POST = handler<{ id: string }>(async ({ actor, params, request }) => {
  if (reportQueues(actor).length === 0) throw notFound();
  return actOnReport(actor, uuid(params.id), await readBody(request, reportActionSchema));
});
