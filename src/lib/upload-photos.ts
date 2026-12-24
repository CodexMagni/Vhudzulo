import { MAX_PHOTO_BYTES, PHOTO_TYPES } from "@/lib/validation/listing";

export type UploadedPhoto = { id: string; fileKey: string; altText: string; isCover: boolean };

/** Vercel refuses requests above about 4.5 MB, and photos from phones are often larger. */
const SEND_AS_IS = 3.5 * 1024 * 1024;
const LONGEST_SIDE = 2400;

/** Makes a large photo smaller in the browser. The server checks and re-encodes whatever arrives. */
async function shrink(file: File): Promise<Blob> {
  if (file.size <= SEND_AS_IS) return file;
  try {
    const picture = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, LONGEST_SIDE / Math.max(picture.width, picture.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(picture.width * scale);
    canvas.height = Math.round(picture.height * scale);
    canvas.getContext("2d")!.drawImage(picture, 0, 0, canvas.width, canvas.height);
    picture.close();
    return await new Promise((done) => canvas.toBlob((small) => done(small ?? file), "image/jpeg", 0.85));
  } catch {
    return file;
  }
}

/** Sends photos one at a time, so one bad file does not lose the others. */
export async function uploadPhotos(listingId: string, files: File[], onProgress: (text: string) => void) {
  const added: UploadedPhoto[] = [], failed: string[] = [];
  for (const [i, file] of files.entries()) {
    onProgress(`Uploading photo ${i + 1} of ${files.length}`);
    if (!PHOTO_TYPES.includes(file.type)) { failed.push(`${file.name}: choose a JPEG, PNG or WebP photo.`); continue; }
    const photo = await shrink(file);
    if (photo.size > MAX_PHOTO_BYTES) { failed.push(`${file.name}: larger than 10 MB.`); continue; }
    try {
      const response = await fetch(`/api/properties/${listingId}/media`, { method: "POST", headers: { "content-type": photo.type }, body: photo });
      const data = await response.json();
      if (response.ok) added.push(data.photo);
      else failed.push(`${file.name}: ${data.fields?.file ?? data.message}`);
    } catch {
      failed.push(`${file.name}: the upload was interrupted. Try again.`);
    }
  }
  return { added, failed };
}
