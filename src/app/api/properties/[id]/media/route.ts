import { MAX_PHOTO_BYTES, mediaOrderSchema } from "@/lib/validation/listing";
import { AppError, signedOut } from "@/server/errors";
import { handler, readBody } from "@/server/http/handler";
import { uuid } from "@/server/http/params";
import { addPhoto, arrangePhotos } from "@/server/services/listings";

const tooLarge = () => new AppError("VALIDATION", "Choose a photo smaller than 10 MB.", { file: "This photo is larger than 10 MB." });

/** One photo per request, sent as the request body, so nothing larger than the limit is ever kept in memory. */
export const POST = handler<{ id: string }>(async ({ actor, request, params }) => {
  if (!actor) throw signedOut();
  const id = uuid(params.id);
  if (Number(request.headers.get("content-length")) > MAX_PHOTO_BYTES) throw tooLarge();
  const chunks: Uint8Array[] = [];
  let size = 0;
  if (request.body) {
    for await (const chunk of request.body as unknown as AsyncIterable<Uint8Array>) {
      size += chunk.length;
      if (size > MAX_PHOTO_BYTES) throw tooLarge();
      chunks.push(chunk);
    }
  }
  return addPhoto(actor, id, Buffer.concat(chunks));
});

export const PUT = handler<{ id: string }>(async ({ actor, request, params }) =>
  arrangePhotos(actor, uuid(params.id), await readBody(request, mediaOrderSchema)));
