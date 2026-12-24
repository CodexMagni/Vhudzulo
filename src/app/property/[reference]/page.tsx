import { ChevronLeft, MapPin } from "lucide-react";
import type { Metadata } from "next";
import Link from "@/components/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { FavouriteButton } from "@/components/favourite-button";
import { Specs } from "@/components/listing-card";
import { pageNumber } from "@/components/pager";
import { Photo } from "@/components/photo";
import { ListingGrid } from "@/components/listing-grid";
import { PropertyComments } from "@/components/property-comments";
import { Reviews } from "@/components/reviews";
import { ButtonLink } from "@/components/ui/button";
import { formatPrice, label } from "@/lib/format";
import { getActor } from "@/server/auth/session";
import { AppError } from "@/server/errors";
import { getPropertyComments, getReviews } from "@/server/services/community";
import { getSaved } from "@/server/services/favourites";
import { getListing } from "@/server/services/properties";
import { getSimilar } from "@/server/services/suggestions";
import { ContactPanel } from "./contact";

const load = cache(async (reference: string) => {
  try {
    return await getListing(await getActor(), reference);
  } catch (error) {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    throw error;
  }
});

export async function generateMetadata({ params }: PageProps<"/property/[reference]">): Promise<Metadata> {
  const listing = await load((await params).reference);
  return { title: `${listing.title}, ${listing.suburb}` };
}

export default async function PropertyPage({ params, searchParams }: PageProps<"/property/[reference]">) {
  const listing = await load((await params).reference);
  const actor = await getActor();
  const page = pageNumber((await searchParams).reviews);
  const [saved, comments, reviews, similar] = await Promise.all([getSaved(actor, [listing.reference]), getPropertyComments(actor, listing.reference), getReviews(actor, listing.reference, page), listing.isPublic ? getSimilar(listing.reference) : []]);
  const chip = "rounded-full bg-white/15 px-4 py-2 text-sm font-medium backdrop-blur";
  return (
    <main id="main" className="bg-deep text-white">
      <div className="mx-auto max-w-[120rem] lg:grid lg:grid-cols-[1.5fr_1fr] lg:gap-10 lg:px-10 lg:py-10 2xl:px-16">
        <div className="relative aspect-[4/5] max-h-[34rem] w-full lg:sticky lg:top-10 lg:aspect-auto lg:h-[max(36rem,calc(100vh-5rem))]">
          {listing.photo && <Photo fileKey={listing.photo.fileKey} alt={listing.photo.altText || listing.title} eager sizes="(min-width: 1024px) 60vw, 100vw" className="object-cover lg:rounded-3xl" />}
          <div className="absolute inset-0 bg-gradient-to-t from-deep to-transparent to-45% lg:hidden" />
          <Link href="/search" aria-label="Back to homes" className="absolute left-4 top-4 grid size-12 place-items-center rounded-full bg-deep/70 backdrop-blur"><ChevronLeft className="size-6" aria-hidden /></Link>
          {listing.isPublic && <div className="absolute right-4 top-4"><FavouriteButton reference={listing.reference} title={listing.title} saved={saved.has(listing.reference)} signedIn={actor !== null} className="bg-deep/70 backdrop-blur" /></div>}
        </div>

        <div className="relative -mt-16 px-5 pb-16 lg:mt-0 lg:px-0">
          {!listing.isPublic && <p className="mb-4 rounded-2xl bg-amber-200 px-4 py-3 text-sm font-medium text-ink">Preview. This listing is not public: {listing.ownerSuspended ? "its provider is suspended" : label(listing.status).toLowerCase()}.</p>}
          <div className="flex flex-wrap gap-2">
            <span className={chip}>{listing.category === "RENT" ? "To rent" : listing.category === "SALE" ? "For sale" : "Development"}</span>
            <span className={chip}>{label(listing.type)}</span>
          </div>
          <h1 className="mt-4 text-3xl lg:text-4xl">{listing.title}</h1>
          <p className="mt-2 flex items-center gap-2 text-white/85"><MapPin className="size-5" aria-hidden /><span>{listing.address && `${listing.address}, `}<Link className="underline" href={`/areas/${listing.areaSlug}`}>{listing.suburb}</Link>, {listing.city}</span></p>
          <p className="mt-6 text-3xl font-semibold">{formatPrice(listing.price, listing.rentalPeriod)}{listing.negotiable && <span className="ml-3 text-base font-normal text-white/80">Negotiable</span>}</p>
          <Specs listing={listing} className="mt-4 !text-base text-white/90" />
          {(listing.editId || listing.mayReview) && (
            <p className="mt-6 flex flex-wrap gap-x-5 rounded-2xl bg-white/10 px-5 py-2 ring-1 ring-white/20">
              {listing.editId && <Link className="py-2 font-medium underline" href={`/provide/listings/${listing.editId}`}>Manage this listing</Link>}
              {listing.mayReview && <Link className="py-2 font-medium underline" href={`/staff/listings/${listing.reference}`}>Review this listing</Link>}
            </p>
          )}
          {listing.mayContact ? <ContactPanel reference={listing.reference} provider={listing.agent ?? listing.provider} />
            : !actor && <ButtonLink href={`/login?next=${encodeURIComponent(`/property/${listing.reference}`)}`} variant="quiet" arrow className="mt-6 w-full">Log in to contact the provider</ButtonLink>}

          {listing.photos.length > 1 && (
            <ul aria-label="More photos" className="mt-8 grid grid-cols-2 gap-3">
              {listing.photos.slice(1).map((p, i) => <li key={p.fileKey} className="relative aspect-[4/3] overflow-hidden rounded-2xl"><Photo fileKey={p.fileKey} alt={p.altText || `${listing.title}, photo ${i + 2}`} sizes="(min-width: 1024px) 220px, 50vw" className="object-cover" /></li>)}
            </ul>
          )}

          <h2 className="mt-10 text-xl">About this property</h2>
          <p className="mt-3 whitespace-pre-line leading-7 text-white/90">{listing.description || "No description yet."}</p>
          {listing.videoUrl && <p className="mt-4"><a className="font-medium underline" href={listing.videoUrl} target="_blank" rel="noopener noreferrer nofollow">Watch the video</a></p>}

          <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-white/20 pt-6 text-sm">
            {[["Reference", listing.reference], ["Parking", listing.parking], ["Land", listing.landArea && `${listing.landArea} m²`], ["Advertised by", listing.agencySlug ? <Link key="agency" className="underline" href={`/agencies/${listing.agencySlug}`}>{listing.provider}</Link> : listing.provider], ["Agent", listing.agent]]
              .filter(([, value]) => value !== null && value !== "")
              .map(([name, value]) => <div key={String(name)}><dt className="text-white/75">{name}</dt><dd className="mt-0.5 text-base font-medium">{value}</dd></div>)}
          </dl>
          {listing.certificateProvided && <p className="mt-6 text-sm leading-6 text-white/80"><strong className="text-white">Certificate details provided.</strong> The agency entered its Fidelity Fund Certificate details. Vhudzulo has not checked them.</p>}

          {listing.features.length > 0 && <>
            <h2 className="mt-8 text-xl">Features</h2>
            <ul className="mt-3 flex flex-wrap gap-2">{listing.features.map((f) => <li key={f} className={chip}>{f}</li>)}</ul>
          </>}
          <p className="mt-8 text-sm leading-6 text-white/80">Stay safe: never pay a deposit before you have viewed the property and confirmed who owns it.</p>
        </div>
      </div>
      {comments && <PropertyComments data={comments} reference={listing.reference} signedIn={actor !== null} />}
      {reviews && <Reviews data={reviews} reference={listing.reference} page={page} signedIn={actor !== null} />}
      {similar.length > 0 && (
        <section aria-labelledby="similar" className="bg-paper pb-12 text-ink">
          <div className="shell"><h2 id="similar" className="mb-4 text-2xl">More homes like this</h2><ListingGrid listings={similar} actor={actor} /></div>
        </section>
      )}
    </main>
  );
}
