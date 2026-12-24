import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { AppError } from "@/server/errors";

/** Photo files on the server's disk. Each photo is kept in two sizes, always re-encoded as WebP. */
const SIZES = { "": 1800, "-small": 800 } as const;
const KEY = /^[0-9a-f-]{36}(-small)?\.webp$/;

const file = (name: string) => path.resolve(/* turbopackIgnore: true */ process.env.UPLOAD_DIR || ".local/uploads", name);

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
  await mkdir(path.dirname(file(id)), { recursive: true });
  await Promise.all(versions.map((v) => writeFile(file(`${id}${v.suffix}.webp`), v.data)));
  return `${id}.webp`;
}

export async function deletePhoto(fileKey: string) {
  if (!KEY.test(fileKey)) return; // demo pictures are part of the site
  await Promise.all(Object.keys(SIZES).map((suffix) => rm(file(fileKey.replace(".webp", `${suffix}.webp`)), { force: true })));
}

export const isPhotoKey = (key: string) => KEY.test(key);
export const readPhoto = (key: string) => readFile(file(key));
