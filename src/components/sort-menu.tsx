import { ChevronDown } from "lucide-react";
import Link from "@/components/link";
import { searchHref, SORTS, type SearchFilters } from "@/lib/validation/search";

export function SortMenu({ filters }: { filters: SearchFilters }) {
  return (
    <details key={filters.sort} className="group relative">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-full bg-white px-4 text-sm font-medium ring-1 ring-mist hover:bg-mist [&::-webkit-details-marker]:hidden">
        <span><span className="text-mute max-sm:sr-only">Sort by: </span>{SORTS[filters.sort]}</span><ChevronDown className="size-4 group-open:rotate-180" aria-hidden />
      </summary>
      <ul className="absolute right-0 z-20 mt-2 w-48 rounded-2xl bg-white p-2 shadow-[0_10px_40px_rgb(23_49_45/0.18)]">
        {(Object.keys(SORTS) as SearchFilters["sort"][]).map((sort) => (
          <li key={sort}><Link href={searchHref(filters, { sort, page: 1 })} aria-current={sort === filters.sort ? "true" : undefined} className={`block rounded-xl px-3 py-2.5 text-sm hover:bg-mist ${sort === filters.sort ? "font-semibold" : ""}`}>{SORTS[sort]}</Link></li>
        ))}
      </ul>
    </details>
  );
}
