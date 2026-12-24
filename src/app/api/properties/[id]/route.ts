import { listingSchema } from "@/lib/validation/listing";
import { handler, readBody } from "@/server/http/handler";
import { uuid } from "@/server/http/params";
import { updateListing } from "@/server/services/listings";

export const PATCH = handler<{ id: string }>(async ({ actor, request, params }) =>
  updateListing(actor, uuid(params.id), await readBody(request, listingSchema)));
