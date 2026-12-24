import Link from "@/components/link";
import { notFound } from "next/navigation";
import { Specs } from "@/components/listing-card";
import { Photo } from "@/components/photo";
import { Notice } from "@/components/ui/field";
import { formatDate, formatDateTime, formatPrice, label } from "@/lib/format";
import { requireActor } from "@/server/auth/session";
import { AppError } from "@/server/errors";
import { getReview } from "@/server/services/moderation";
import { DecisionForm } from "./form";

export const metadata = { title: "Review a listing" };

export default async function ReviewPage({ params }: PageProps<"/staff/listings/[reference]">) {
  const { reference } = await params;
  const actor = await requireActor(`/staff/listings/${encodeURIComponent(reference)}`);
  const review = await getReview(actor, reference).catch((error) => {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    throw error;
  });
  const { listing } = review;
  const facts = [
    ["Category", label(listing.category)], ["Type", label(listing.type)], ["Parking", listing.parking], ["Land", listing.landArea && `${listing.landArea} m²`],
    ["Advertised by", listing.provider], ["Agent", listing.agent], ["Agency certificate expires", review.certificateExpiry && formatDate(review.certificateExpiry)],
    ["First published", review.publishedBefore && formatDate(review.publishedBefore)], ["Features", listing.features.join(", ")],
  ].filter(([, value]) => value !== null && value !== "");
  return (
    <>
      <Link href="/staff/listings" className="text-sm font-medium underline">Listing review</Link>
      <h1 className="mt-2 text-3xl">{listing.title}</h1>
      <p className="mt-1 text-mute">{listing.reference}, {listing.suburb}, {listing.city}. <Link className="underline" href={`/property/${listing.reference}`}>See the property page</Link></p>
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-5">
          <ul className="grid grid-cols-2 gap-3">{listing.photos.map((p, i) => <li key={p.fileKey} className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-mist first:col-span-2"><Photo fileKey={p.fileKey} alt={p.altText || `Photo ${i + 1}`} sizes="(min-width: 1024px) 640px, 100vw" className="object-cover" /></li>)}</ul>
          <section className="panel">
            <p className="text-2xl font-semibold">{formatPrice(listing.price, listing.rentalPeriod)}{listing.negotiable && <span className="ml-3 text-base font-normal text-mute">Negotiable</span>}</p>
            <Specs listing={listing} className="mt-2" />
            <p className="mt-4 whitespace-pre-line break-words leading-7">{listing.description}</p>
            {listing.videoUrl && <p className="mt-3 break-all text-sm">Video: <a className="underline" href={listing.videoUrl} target="_blank" rel="noopener noreferrer nofollow">{listing.videoUrl}</a></p>}
            <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-mist pt-5 text-sm">{facts.map(([name, value]) => <div key={String(name)}><dt className="text-mute">{name}</dt><dd className="font-medium">{value}</dd></div>)}</dl>
          </section>
        </div>
        <div className="space-y-5 lg:sticky lg:top-5">
          <section className="panel">
            <h2 className="mb-3 text-xl">{label(listing.status)}</h2>
            {review.conflict ? <Notice>You are linked to this listing, so another moderator must decide.</Notice>
              : review.options.length ? <DecisionForm key={review.basedOn} id={review.id} basedOn={review.basedOn} options={review.options} /> : <p className="text-mute">There is nothing to decide right now.</p>}
          </section>
          <section className="panel">
            <h2 className="text-xl">Earlier decisions</h2>
            {review.history.length === 0 ? <p className="mt-2 text-mute">None yet.</p> : (
              <ol className="mt-2 divide-y divide-mist">{review.history.map((d) => <li key={d.id} className="py-3"><p className="font-medium">{label(d.decision)}</p><p className="whitespace-pre-line break-words text-sm leading-6">{d.reason}</p><p className="text-sm text-mute">{d.moderator.name}, {formatDateTime(d.decidedAt)}</p></li>)}</ol>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
