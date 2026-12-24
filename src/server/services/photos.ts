import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { del, get, put } from "@vercel/blob";
import sharp from "sharp";
import { AppError } from "@/server/errors";

/** Photo files, in Vercel's private storage when it is connected, otherwise on the server's disk. Each photo is kept in two sizes, always re-encoded as WebP. */
const SIZES = { "": 1800, "-small": 800 } as const;
const KEY = /^[0-9a-f-]{36}(-small)?\.webp$/;

const file = (name: string) => path.resolve(/* turbopackIgnore: true */ process.env.UPLOAD_DIR || ".local/uploads", name);

const online = () => Boolean(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN);

async function save(name: string, data: Buffer) {
  if (online()) return void await put(name, data, { access: "private", contentType: "image/webp" });
  // Vercel has no disk that keeps files.
  if (process.env.VERCEL) throw new Error("Photo storage is missing: connect a private Blob store to this Vercel project.");
  await mkdir(path.dirname(file(name)), { recursive: true });
  await writeFile(file(name), data);
}

export async function storePhoto(input: Buffer) {
  const refuse = () => new AppError("VALIDATION", "Choose a JPEG, PNG or WebP photo.", { file: "This file is not a photo we can use." });
  if (input.length === 0) throw refuse();
  // The real format is read from the content. The name and type sent by the browser are ignored.
  const open = () => sharp(input, { limitInputPixels: 60_000_000, failOn: "error" });
  const format = await open().metadata().then((m) => m.format, () => null);
  if (!format || !["jpeg", "png", "webp"].includes(format)) throw refuse();

  // Re-encoding drops all hidden data, including where the photo was taken. autoOrient keeps it upright.
  const versions = await Promise.all(Object.entries(SIZES).map(async ([suffix, width]) => ({
    suffix, data: await open().autoOrient().resize({ width, height: width, fit: "inside", withoutEnlargement: true }).webp({ quality: 78 }).toBuffer(),
  }))).catch(() => { throw refuse(); });

  const id = randomUUID();
  await Promise.all(versions.map((v) => save(`${id}${v.suffix}.webp`, v.data)));
  return `${id}.webp`;
}

export async function deletePhoto(fileKey: string) {
  if (!KEY.test(fileKey)) return; // demo pictures are part of the site
  const names = Object.keys(SIZES).map((suffix) => fileKey.replace(".webp", `${suffix}.webp`));
  if (online()) await del(names);
  else await Promise.all(names.map((name) => rm(file(name), { force: true })));
}

export const isPhotoKey = (key: string) => KEY.test(key);

export async function readPhoto(key: string): Promise<Uint8Array> {
  if (!online()) return readFile(file(key));
  const found = await get(key, { access: "private" });
  if (!found?.stream) throw new Error("No such photo");
  return new Uint8Array(await new Response(found.stream).arrayBuffer());
}
