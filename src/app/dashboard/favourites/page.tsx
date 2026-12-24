import { FavouriteButton } from "@/components/favourite-button";
import { ListingCard } from "@/components/listing-card";
import { Pager, pageNumber } from "@/components/pager";
import { ButtonLink } from "@/components/ui/button";
import { requireActor } from "@/server/auth/session";
import { listFavourites } from "@/server/services/favourites";

export const metadata = { title: "Saved homes" };

export default async function FavouritesPage({ searchParams }: PageProps<"/dashboard/favourites">) {
  const page = pageNumber((await searchParams).page);
  const { rows, pages } = await listFavourites(await requireActor("/dashboard/favourites"), page);
  return (
    <>
      <h1 className="mb-5 text-3xl">Saved homes</h1>
      {rows.length === 0 ? (
        <div className="panel text-center"><p className="text-lg font-medium">You have not saved any homes yet.</p><p className="mt-1 text-mute">Tap the heart on a home to keep it here.</p><ButtonLink href="/search" className="mt-5">Browse homes</ButtonLink></div>
      ) : (
        <ul className="grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {rows.map((row) => row.available
            ? <li key={row.card.reference}><ListingCard listing={row.card} saved signedIn /></li>
            : (
              <li key={row.reference} className="relative flex aspect-[4/3] flex-col justify-end rounded-3xl bg-mist p-5">
                <div className="absolute right-3 top-3"><FavouriteButton reference={row.reference} title={row.reference} saved signedIn className="bg-white" /></div>
                <h2 className="text-lg">No longer available</h2>
                <p className="text-sm text-mute">{row.reference}, {row.suburb}, {row.city}</p>
              </li>
            ))}
        </ul>
      )}
      <Pager page={page} pages={pages} href={(n) => `/dashboard/favourites?page=${n}`} />
    </>
  );
}
