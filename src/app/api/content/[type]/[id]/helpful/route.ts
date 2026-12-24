import { CONTENT_TYPES } from "@/lib/community";
import { notFound } from "@/server/errors";
import { handler } from "@/server/http/handler";
import { uuid } from "@/server/http/params";
import { setHelpful } from "@/server/services/community";

const change = (helpful: boolean) => handler<{ type: string; id: string }>(async ({ actor, params }) => {
  const type = CONTENT_TYPES.find((t) => t === params.type);
  if (!type) throw notFound();
  return setHelpful(actor, type, uuid(params.id), helpful);
});
export const PUT = change(true);
export const DELETE = change(false);
