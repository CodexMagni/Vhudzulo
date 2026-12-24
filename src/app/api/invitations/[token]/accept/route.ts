import { handler } from "@/server/http/handler";
import { acceptInvitation } from "@/server/services/agencies";

export const POST = handler<{ token: string }>(async ({ actor, params }) => acceptInvitation(actor, params.token));
