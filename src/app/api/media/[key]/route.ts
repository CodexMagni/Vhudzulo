import { handler } from "@/server/http/handler";
import { getPhoto } from "@/server/services/listings";

/** Kept only briefly in the visitor's own browser, so a photo disappears soon after its listing does. */
export const GET = handler<{ key: string }>(async ({ actor, params }) =>
  new Response(new Uint8Array(await getPhoto(actor, params.key)), {
    headers: { "content-type": "image/webp", "cache-control": "private, max-age=300", vary: "cookie" },
  }));
