"use client";
import { ArrowLeft, ArrowRight, ImagePlus, Star, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Photo } from "@/components/photo";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/field";
import { api } from "@/lib/api";
import { MAX_PHOTO_BYTES, MAX_PHOTOS, PHOTO_TYPES } from "@/lib/validation/listing";

type Item = { id: string; fileKey: string; altText: string; isCover: boolean };

export function PhotoManager({ listingId, photos, published, canEdit }: { listingId: string; photos: Item[]; published: boolean; canEdit: boolean }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState(photos);
  const [progress, setProgress] = useState("");
  const [problems, setProblems] = useState<string[]>([]);
  const busy = progress !== "";
  const url = `/api/properties/${listingId}/media`;
  const agree = () => !published || window.confirm("Changing the photos sends this listing back for review. It will not be public until it is approved. Continue?");

  async function upload(files: File[]) {
    if (files.length === 0 || !agree()) return;
    const failed: string[] = [];
    for (const [i, file] of files.entries()) {
      setProgress(`Uploading photo ${i + 1} of ${files.length}`);
      if (!PHOTO_TYPES.includes(file.type)) { failed.push(`${file.name}: choose a JPEG, PNG or WebP photo.`); continue; }
      if (file.size > MAX_PHOTO_BYTES) { failed.push(`${file.name}: larger than 10 MB.`); continue; }
      try {
        const response = await fetch(url, { method: "POST", headers: { "content-type": file.type }, body: file });
        const data = await response.json();
        if (response.ok) setItems((now) => [...now, data.photo]);
        else failed.push(`${file.name}: ${data.fields?.file ?? data.message}`);
      } catch {
        failed.push(`${file.name}: the upload was interrupted. Try again.`);
      }
    }
    setProblems(failed);
    setProgress("");
    router.refresh();
  }

  async function arrange(next: Item[]) {
    const before = items;
    setItems(next);
    setProgress("Saving");
    const result = await api(url, "PUT", { photos: next.map(({ id, altText }) => ({ id, altText })), coverId: next.find((p) => p.isCover)!.id });
    if (!result.ok) setItems(before);
    setProblems(result.ok ? [] : [result.message]);
    setProgress("");
    router.refresh();
  }
  function move(from: number, to: number) {
    const next = [...items];
    next.splice(to, 0, ...next.splice(from, 1));
    void arrange(next);
  }
  async function remove(photo: Item) {
    if (!(published ? agree() : window.confirm("Remove this photo?"))) return;
    setProgress("Removing");
    const result = await api(`${url}/${photo.id}`, "DELETE", {});
    if (result.ok) {
      setItems((now) => {
        const left = now.filter((p) => p.id !== photo.id);
        return photo.isCover ? left.map((p, i) => ({ ...p, isCover: i === 0 })) : left;
      });
    }
    setProblems(result.ok ? [] : [result.message]);
    setProgress("");
    router.refresh();
  }

  const tool = "grid size-11 place-items-center rounded-full hover:bg-mist disabled:opacity-35";
  return (
    <section className="panel" aria-labelledby="photos">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 id="photos" className="text-xl">Photos</h2><p className="text-sm text-mute">{items.length} of {MAX_PHOTOS}. JPEG, PNG or WebP, up to 10 MB each.</p></div>
        {canEdit && <Button variant="quiet" disabled={busy || items.length >= MAX_PHOTOS} onClick={() => input.current?.click()}><ImagePlus className="size-5" aria-hidden />Add photos</Button>}
        <input ref={input} type="file" multiple accept={PHOTO_TYPES.join(",")} aria-label="Choose photos" className="sr-only" tabIndex={-1}
          onChange={(e) => { const files = [...(e.target.files ?? [])].slice(0, MAX_PHOTOS - items.length); e.target.value = ""; void upload(files); }} />
      </div>
      <p role="status" className="mt-2 text-sm">{progress}</p>
      {problems.length > 0 && <Notice tone="error"><ul>{problems.map((p) => <li key={p}>{p}</li>)}</ul></Notice>}
      <ul className="mt-3 grid gap-4 sm:grid-cols-2">
        {items.map((p, i) => (
          <li key={p.id} className="overflow-hidden rounded-2xl ring-1 ring-mist">
            <div className="relative aspect-[4/3] bg-mist">
              <Photo fileKey={p.fileKey} alt={p.altText || `Photo ${i + 1}`} sizes="(min-width: 640px) 320px, 100vw" className="object-cover" />
              {p.isCover && <span className="absolute left-3 top-3 rounded-full bg-white px-3 py-1 text-sm font-medium">Cover</span>}
            </div>
            {canEdit && <>
              <div className="flex justify-between px-2 pt-1">
                <button type="button" className={tool} disabled={busy || i === 0} aria-label={`Move photo ${i + 1} earlier`} onClick={() => move(i, i - 1)}><ArrowLeft className="size-5" aria-hidden /></button>
                <button type="button" className={tool} disabled={busy || i === items.length - 1} aria-label={`Move photo ${i + 1} later`} onClick={() => move(i, i + 1)}><ArrowRight className="size-5" aria-hidden /></button>
                <button type="button" className={tool} disabled={busy || p.isCover} aria-label={`Use photo ${i + 1} as cover`} onClick={() => arrange(items.map((x) => ({ ...x, isCover: x.id === p.id })))}><Star className="size-5" aria-hidden /></button>
                <button type="button" className={`${tool} text-danger`} disabled={busy} aria-label={`Remove photo ${i + 1}`} onClick={() => remove(p)}><Trash2 className="size-5" aria-hidden /></button>
              </div>
              <label className="block px-3 pb-3"><span className="text-sm text-mute">Describe photo {i + 1} for people who cannot see it</span>
                <input defaultValue={p.altText} maxLength={160} disabled={busy} className="mt-1 min-h-11 w-full rounded-xl border border-line px-3"
                  onBlur={(e) => { const altText = e.target.value.trim(); if (altText !== p.altText) void arrange(items.map((x) => (x.id === p.id ? { ...x, altText } : x))); }} />
              </label>
            </>}
          </li>
        ))}
      </ul>
    </section>
  );
}
