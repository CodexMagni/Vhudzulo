import { getSaved } from "@/server/services/favourites";
import type { ListingCard as Listing } from "@/server/services/properties";
import type { MaybeActor } from "@/server/policies";
import { ListingCard } from "./listing-card";

export async function ListingGrid({ listings, actor, eager = false }: { listings: Listing[]; actor: MaybeActor; eager?: boolean }) {
  const saved = await getSaved(actor, listings.map((l) => l.reference));
  return (
    <ul className="grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {listings.map((l, i) => <li key={l.reference}><ListingCard listing={l} priority={eager && i === 0} saved={saved.has(l.reference)} signedIn={actor !== null} /></li>)}
    </ul>
  );
}
