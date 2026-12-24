import { newListingSchema } from "@/lib/validation/listing";
import { readSearch } from "@/lib/validation/search";
import { signedOut } from "@/server/errors";
import { handler, readBody } from "@/server/http/handler";
import { createListing } from "@/server/services/listings";
import { searchListings } from "@/server/services/search";

export const GET = handler(async ({ request }) => searchListings(readSearch(Object.fromEntries(new URL(request.url).searchParams))));

export const POST = handler(async ({ actor, request }) => {
  if (!actor) throw signedOut();
  return createListing(actor, await readBody(request, newListingSchema));
});
