"use client";
import { Search, SlidersHorizontal } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, SelectField } from "@/components/ui/field";
import { label } from "@/lib/format";
import { PROPERTY_TYPES } from "@/lib/validation/listing";
import { readSearch, searchHref, SORTS, type SearchFilters } from "@/lib/validation/search";

const AT_LEAST = [1, 2, 3, 4, 5];

/** A normal form that also works before the page's scripts load. The scripts only tidy the address. */
export function SearchForm({ filters }: { filters: SearchFilters }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const active = [filters.type, filters.min, filters.max, filters.beds, filters.baths, filters.parking].filter(Boolean).length;
  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setOpen(false);
    router.push(searchHref(readSearch(Object.fromEntries([...new FormData(event.currentTarget)].map(([k, v]) => [k, String(v)])))));
  };
  const count = (name: "beds" | "baths" | "parking", text: string) => (
    <SelectField label={text} name={name} defaultValue={filters[name] ?? ""}><option value="">Any</option>{AT_LEAST.map((n) => <option key={n} value={n}>{n} or more</option>)}</SelectField>
  );
  return (
    <form action="/search" onSubmit={submit} role="search">
      {filters.category && <input type="hidden" name="category" value={filters.category} />}
      <div className="flex gap-2 rounded-[1.75rem] bg-white p-2 shadow-[0_8px_30px_rgb(23_49_45/0.08)]">
        <label className="flex flex-1 items-center gap-3 rounded-3xl bg-mist px-4 focus-within:ring-3 focus-within:ring-[#c77b1e]">
          <Search className="size-5 shrink-0" aria-hidden />
          <span className="sr-only">Search by place, property type or keyword</span>
          <input name="q" defaultValue={filters.q} maxLength={80} placeholder="Suburb, city or keyword" className="min-h-12 w-full min-w-0 bg-transparent placeholder:text-mute focus:outline-none" />
        </label>
        <Button type="submit" className="!rounded-3xl">Search</Button>
      </div>
      <Button variant="quiet" aria-expanded={open} aria-controls="filters" onClick={() => setOpen(!open)} className="mt-3 w-full md:hidden"><SlidersHorizontal className="size-5" aria-hidden />Filter and sort{active > 0 && ` (${active})`}</Button>
      <div id="filters" className={`panel mt-3 grid-cols-2 items-end gap-4 md:grid md:grid-cols-4 ${open ? "grid" : "hidden"}`}>
        <Field label="Lowest price (R)" name="min" inputMode="numeric" defaultValue={filters.min} />
        <Field label="Highest price (R)" name="max" inputMode="numeric" defaultValue={filters.max} />
        <SelectField label="Property type" name="type" defaultValue={filters.type ?? ""}><option value="">Any</option>{PROPERTY_TYPES.map((t) => <option key={t} value={t}>{label(t)}</option>)}</SelectField>
        {count("beds", "Bedrooms")}
        {count("baths", "Bathrooms")}
        {count("parking", "Parking")}
        <SelectField label="Sort by" name="sort" defaultValue={filters.sort}>{Object.entries(SORTS).map(([value, text]) => <option key={value} value={value}>{text}</option>)}</SelectField>
        <Button type="submit" className="max-md:col-span-2">Show homes</Button>
      </div>
    </form>
  );
}
