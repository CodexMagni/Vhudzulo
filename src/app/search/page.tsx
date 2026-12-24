import Link from "@/components/link";
import { CategoryLinks } from "@/components/category-links";
import { Header, SearchBox } from "@/components/header";
import { ListingGrid } from "@/components/listing-grid";
import { Pager } from "@/components/pager";
import { SortMenu } from "@/components/sort-menu";
import { TypeLinks } from "@/components/type-links";
import { ButtonLink } from "@/components/ui/button";
import { readSearch, searchHref } from "@/lib/validation/search";
import { getActor } from "@/server/auth/session";
import { searchListings } from "@/server/services/search";
import { SearchForm } from "./form";

export async function generateMetadata({ searchParams }: PageProps<"/search">) {
  const { q } = readSearch(await searchParams);
  return { title: q ? `Homes matching “${q}”` : "Search homes" };
}

export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const filters = readSearch(await searchParams);
  const [actor, { listings, total, pages }] = await Promise.all([getActor(), searchListings(filters)]);
  const narrowed = Boolean(filters.type || filters.min || filters.max || filters.beds || filters.baths || filters.parking);
  const without = { q: filters.q, category: filters.category, sort: filters.sort };
  return (
    <>
      <Header actor={actor} finding search={<SearchBox key={filters.q} value={filters.q} form="filters" />} />
      <TypeLinks current={filters.type} href={(type) => searchHref(filters, { type, page: 1 })} />
      <main id="main" className="shell pb-6">
        <SearchForm key={searchHref(filters)} filters={filters} sort={<SortMenu filters={filters} />}
          chips={<CategoryLinks current={filters.category} href={(category) => searchHref(filters, { category, page: 1 })} />} />
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4">
          <h1 className="text-2xl">{total} {total === 1 ? "home" : "homes"}{filters.q && ` for “${filters.q}”`}</h1>
          {narrowed && <Link href={searchHref(without)} className="py-2 text-sm font-medium underline">Clear filters</Link>}
        </div>
        <h2 className="sr-only">Results</h2>
        {listings.length > 0 ? <ListingGrid listings={listings} actor={actor} eager /> : (
          <div className="panel text-center">
            <p className="text-lg font-medium">{total > 0 ? "There are no more homes on this page." : "No homes match this search yet."}</p>
            <p className="mx-auto mt-1 max-w-md leading-7 text-mute">{total > 0 ? "Go back to the first page." : narrowed ? "Try a wider price range or fewer filters." : "Try the name of the city, a nearby suburb, or fewer words."}</p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              {total > 0 ? <ButtonLink href={searchHref(filters, { page: 1 })}>First page</ButtonLink> : narrowed && <ButtonLink href={searchHref(without)}>Clear filters</ButtonLink>}
              <ButtonLink href="/search" variant="quiet">Show all homes</ButtonLink>
            </div>
          </div>
        )}
        {listings.length > 0 && <Pager page={filters.page} pages={pages} href={(page) => searchHref(filters, { page })} />}
      </main>
    </>
  );
}
