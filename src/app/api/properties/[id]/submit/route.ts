import { handler } from "@/server/http/handler";
import { uuid } from "@/server/http/params";
import { submitListing } from "@/server/services/listings";

export const POST = handler<{ id: string }>(async ({ actor, params }) => submitListing(actor, uuid(params.id)));
