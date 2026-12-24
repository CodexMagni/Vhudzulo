import { handler } from "@/server/http/handler";
import { removeFavourite, saveFavourite } from "@/server/services/favourites";

/** For the public, a listing's ID is its reference, such as VHU-10482. */
export const PUT = handler<{ id: string }>(async ({ actor, params }) => saveFavourite(actor, params.id));
export const DELETE = handler<{ id: string }>(async ({ actor, params }) => removeFavourite(actor, params.id));
