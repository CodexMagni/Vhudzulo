import { Search } from "lucide-react";
import type { ReactNode } from "react";
import Link from "@/components/link";
import type { MaybeActor } from "@/server/policies";
import { Logo } from "./logo";

/** The site's one search box. On the search page it belongs to the filter form there, so both are sent together. */
export function SearchBox({ value, form }: { value?: string; form?: string }) {
  return (
    <div className="flex w-full items-center gap-2 rounded-full border border-line/60 bg-white p-1.5 pl-5 shadow-[0_4px_18px_rgb(23_49_45/0.07)] focus-within:ring-3 focus-within:ring-[#c77b1e]">
      <label className="flex min-w-0 flex-1 items-center">
        <span className="sr-only">Search by place, property type or keyword</span>
        <input name="q" form={form} defaultValue={value} maxLength={80} placeholder="Suburb, city or keyword" className="min-h-11 w-full min-w-0 bg-transparent placeholder:text-mute focus:outline-none" />
      </label>
      <button type="submit" form={form} aria-label="Search" className="pine-fill grid size-11 shrink-0 place-items-center rounded-full text-white hover:brightness-125"><Search className="size-5" aria-hidden /></button>
    </div>
  );
}

/** `search` replaces the search box. Phones show the box only on pages about finding a home. */
export function Header({ actor, search, finding = false }: { actor: MaybeActor; search?: ReactNode; finding?: boolean }) {
  const link = "rounded-full px-3.5 py-2.5 text-sm font-medium hover:bg-mist";
  return (
    <header className="border-b border-mist bg-white">
      <div className="shell flex flex-wrap items-center gap-x-6 gap-y-3 py-3">
        <Logo />
        <div className={`order-last w-full lg:order-none lg:mx-auto lg:w-auto lg:max-w-xl lg:flex-1 ${finding ? "" : "max-lg:hidden"}`}>
          {search ?? <form action="/search" role="search"><SearchBox /></form>}
        </div>
        <nav aria-label="Site" className="ml-auto flex items-center gap-1 lg:ml-0">
          <div className="hidden md:flex">
            <Link className={`${link} lg:max-xl:hidden`} href="/search?category=SALE">Buy</Link>
            <Link className={`${link} lg:max-xl:hidden`} href="/search?category=RENT">Rent</Link>
            <Link className={link} href="/areas">Neighbourhoods</Link>
          </div>
          <Link href="/provide/start" className="mx-1 hidden rounded-full px-4 py-2.5 text-sm font-medium ring-1 ring-ink hover:bg-mist md:block">List your property</Link>
          {actor ? (
            <Link href="/dashboard" className="flex items-center gap-2 rounded-full bg-white py-1 pl-1 pr-4 text-sm font-medium ring-1 ring-mist hover:bg-mist">
              <span aria-hidden className="pine-fill grid size-9 place-items-center rounded-full text-white">{actor.name.charAt(0).toUpperCase()}</span>
              {actor.name.split(" ")[0]}
            </Link>
          ) : (
            <>
              <Link className={link} href="/login">Log in</Link>
              <Link href="/register" className="pine-fill rounded-full px-5 py-2.5 text-sm font-medium text-white hover:brightness-125 max-sm:hidden">Sign up</Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
