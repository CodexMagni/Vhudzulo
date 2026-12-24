import { Bath, BedDouble, Maximize } from "lucide-react";
import Link from "@/components/link";
import { formatPrice } from "@/lib/format";
import { FavouriteButton } from "./favourite-button";
import { Photo } from "./photo";
import type { ListingCard as Listing } from "@/server/services/properties";

export function Specs({ listing, className = "" }: { listing: Pick<Listing, "bedrooms" | "bathrooms" | "floorArea">; className?: string }) {
  const items = [
    listing.bedrooms !== null && { icon: BedDouble, text: `${listing.bedrooms} ${listing.bedrooms === 1 ? "bed" : "beds"}` },
    listing.bathrooms !== null && { icon: Bath, text: `${listing.bathrooms} ${listing.bathrooms === 1 ? "bath" : "baths"}` },
    listing.floorArea !== null && { icon: Maximize, text: `${listing.floorArea} m²` },
  ].filter((i) => i !== false);
  return (
    <ul className={`flex flex-wrap items-center gap-x-4 gap-y-1 text-sm ${className}`}>
      {items.map(({ icon: Icon, text }) => <li key={text} className="flex items-center gap-1.5"><Icon className="size-4" aria-hidden />{text}</li>)}
    </ul>
  );
}

export function ListingCard({ listing, priority = false, saved, signedIn }: { listing: Listing; priority?: boolean; saved: boolean; signedIn: boolean }) {
  return (
    <div className="relative">
      <Link href={`/property/${listing.reference}`} className="group relative isolate block aspect-[3/2] overflow-hidden rounded-3xl bg-deep text-white shadow-[0_10px_30px_rgb(23_49_45/0.14)]">
      {listing.photo && (
        <Photo fileKey={listing.photo.fileKey} alt={listing.photo.altText || `${listing.title}, ${listing.suburb}`} eager={priority}
          sizes="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw"
          className="-z-10 object-cover object-bottom transition duration-500 group-hover:scale-105" />
      )}
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-deep via-deep/70 via-30% to-transparent to-65%" />
      <span className="absolute left-4 top-4 rounded-full bg-white px-3.5 py-1.5 text-sm font-medium text-ink">
        {listing.isNew ? "New" : listing.category === "RENT" ? "To rent" : listing.category === "SALE" ? "For sale" : "Development"}
      </span>
      <div className="absolute inset-x-0 bottom-0 p-4">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="truncate text-lg">{listing.title}</h3>
          <p className="shrink-0 font-semibold">{formatPrice(listing.price, listing.rentalPeriod)}</p>
        </div>
        <p className="mb-1.5 text-sm text-white/85">{listing.suburb}, {listing.city}</p>
        <Specs listing={listing} className="text-white/90" />
      </div>
    </Link>
      <div className="absolute right-3 top-3"><FavouriteButton reference={listing.reference} title={listing.title} saved={saved} signedIn={signedIn} className="bg-white text-ink shadow-sm" /></div>
    </div>
  );
}
