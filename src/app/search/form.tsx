"use client";
import { SlidersHorizontal } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { SubmitButton } from "@/components/ui/submit-button";
import { Field, SelectField } from "@/components/ui/field";
import { readSearch, searchHref, type SearchFilters } from "@/lib/validation/search";

const AT_LEAST = [1, 2, 3, 4, 5];

/** The filters. The search box in the header belongs to this form too. */
export function SearchForm({ filters, chips, sort }: { filters: SearchFilters; chips: ReactNode; sort: ReactNode }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const active = [filters.min, filters.max, filters.beds, filters.baths, filters.parking].filter(Boolean).length;
  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setOpen(false);
    router.push(searchHref(readSearch(Object.fromEntries([...new FormData(event.currentTarget)].map(([k, v]) => [k, String(v)])))));
  };
  const count = (name: "beds" | "baths" | "parking", text: string) => (
    <SelectField label={text} name={name} defaultValue={filters[name] ?? ""}><option value="">Any</option>{AT_LEAST.map((n) => <option key={n} value={n}>{n} or more</option>)}</SelectField>
  );
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-4">
        {chips}
        <div className="flex items-center gap-2">
          <button type="button" aria-expanded={open} aria-controls="filter-fields" onClick={() => setOpen(!open)} className={`flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-medium ring-1 ${active > 0 ? "bg-ink text-white ring-ink" : "bg-white ring-mist hover:bg-mist"}`}>
            <SlidersHorizontal className="size-4" aria-hidden />Filter{active > 0 && ` (${active})`}
          </button>
          {sort}
        </div>
      </div>
      <form id="filters" action="/search" onSubmit={submit} role="search" aria-label="Filters">
        {(["category", "type"] as const).map((name) => filters[name] && <input key={name} type="hidden" name={name} value={filters[name]} />)}
        {filters.sort !== "newest" && <input type="hidden" name="sort" value={filters.sort} />}
        <div id="filter-fields" className={`panel mb-6 grid-cols-2 items-end gap-4 md:grid-cols-3 xl:grid-cols-6 ${open ? "grid" : "hidden"}`}>
          <Field label="Lowest price (R)" name="min" inputMode="numeric" defaultValue={filters.min} />
          <Field label="Highest price (R)" name="max" inputMode="numeric" defaultValue={filters.max} />
          {count("beds", "Bedrooms")}
          {count("baths", "Bathrooms")}
          {count("parking", "Parking")}
          <SubmitButton className="max-md:w-full">Show homes</SubmitButton>
        </div>
      </form>
    </>
  );
}
