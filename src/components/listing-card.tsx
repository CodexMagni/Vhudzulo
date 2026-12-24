import { Bath, BedDouble, Maximize, Star } from "lucide-react";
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
  const pill = "rounded-full bg-mist px-2.5 py-1 text-xs font-medium";
  return (
    <div className="relative">
      <Link href={`/property/${listing.reference}`} className="group block rounded-3xl">
        <div className="relative aspect-[4/3] overflow-hidden rounded-3xl bg-mist shadow-[0_10px_30px_rgb(23_49_45/0.10)]">
          {listing.photo && (
            <Photo fileKey={listing.photo.fileKey} alt={listing.photo.altText || `${listing.title}, ${listing.suburb}`} eager={priority}
              sizes="(min-width: 1280px) 25vw, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
              className="object-cover transition duration-500 group-hover:scale-105" />
          )}
          <span className="absolute left-3 top-3 rounded-full bg-white px-3.5 py-1.5 text-sm font-medium">{listing.category === "RENT" ? "To rent" : listing.category === "SALE" ? "For sale" : "Development"}</span>
        </div>
        <div className="px-1 pt-3">
          {(listing.isNew || listing.tags.length > 0) && (
            <p className="mb-2 flex flex-wrap gap-1.5">
              {listing.isNew && <span className="pine-fill rounded-full px-2.5 py-1 text-xs font-medium text-white">New</span>}
              {listing.tags.map((t) => <span key={t} className={pill}>{t}</span>)}
            </p>
          )}
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="truncate text-lg group-hover:underline">{listing.title}</h3>
            {listing.rating !== null && (
              <p className="flex shrink-0 items-center gap-1 text-sm font-medium">
                <Star className="size-4 fill-amber-400 text-amber-400" aria-hidden /><span className="sr-only">Rated </span>{listing.rating.toFixed(1)}<span className="text-mute"><span className="sr-only"> out of 5, reviews: </span>({listing.reviews})</span>
              </p>
            )}
          </div>
          <p className="text-sm text-mute">{listing.suburb}, {listing.city}</p>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <Specs listing={listing} />
            <p className="ml-auto text-lg font-semibold">{formatPrice(listing.price, listing.rentalPeriod)}</p>
          </div>
        </div>
      </Link>
      <div className="absolute right-3 top-3"><FavouriteButton reference={listing.reference} title={listing.title} saved={saved} signedIn={signedIn} className="!size-11 bg-white text-ink shadow-sm" /></div>
    </div>
  );
}
