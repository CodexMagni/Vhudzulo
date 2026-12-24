import Link from "@/components/link";
import { formatPrice, label } from "@/lib/format";
import type { ManagedListing } from "@/server/services/properties";

export function ListingRows({ listings, empty }: { listings: ManagedListing[]; empty: string }) {
  if (listings.length === 0) return <p className="panel text-mute">{empty}</p>;
  return (
    <ul className="space-y-3">
      {listings.map((l) => (
        <li key={l.id}>
          <Link href={`/provide/listings/${l.id}`} className="panel flex flex-wrap items-center justify-between gap-2 !p-4 hover:bg-mist">
            <span><span className="block font-medium">{l.title}</span><span className="text-sm text-mute">{l.reference}, {l.suburb}, {formatPrice(l.price, l.rentalPeriod)}</span>{l.reason && <span className="mt-1 block text-sm text-danger">Moderator: {l.reason}</span>}</span>
            <span className="rounded-full bg-mist px-3 py-1 text-sm">{label(l.status)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
