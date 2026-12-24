import { Search } from "lucide-react";
import Image from "next/image";
import Link from "@/components/link";
import { CategoryLinks } from "@/components/category-links";
import { Header } from "@/components/header";
import { ListingGrid } from "@/components/listing-grid";
import { Button, ButtonLink } from "@/components/ui/button";
import { searchHref } from "@/lib/validation/search";
import { getActor } from "@/server/auth/session";
import { listPublished } from "@/server/services/properties";

export default async function HomePage() {
  const [actor, listings] = await Promise.all([getActor(), listPublished()]);

  return (
    <>
      <Header actor={actor} />
      <main id="main">
        <section className={`shell relative ${actor ? "max-md:hidden" : ""}`}>
          <div className="relative flex min-h-[34rem] flex-col justify-end pb-6 md:min-h-[30rem] md:justify-center md:pb-0">
            <div className="hero-fade absolute -right-5 top-0 h-80 w-[92%] md:h-full md:w-[60%] md:rounded-r-3xl">
              <Image src="/demo/villa-dusk.webp" alt="" fill preload sizes="(min-width: 768px) 800px, 92vw" className="object-cover md:rounded-3xl" />
            </div>
            <div className="relative max-w-lg">
              <h1 className="text-[1.8rem] leading-tight sm:text-4xl lg:text-[2.6rem]"><span className="block">Find a Place.</span> <span className="block">Discover a Community.</span></h1>
              <p className="mt-4 max-w-sm text-lg leading-7 text-mute">Homes to buy and rent across South Africa, from agencies and private owners.</p>
              <ButtonLink href="#homes" arrow className="mt-7 w-full md:hidden">Start searching</ButtonLink>
            </div>
          </div>
        </section>

        <section id="homes" className="shell scroll-mt-4 md:mt-4" aria-label="Homes">
          <form action="/search" role="search" className="flex gap-2 rounded-[1.75rem] bg-white p-2 shadow-[0_8px_30px_rgb(23_49_45/0.08)]">
            <label className="flex flex-1 items-center gap-3 rounded-3xl bg-mist px-4 focus-within:ring-3 focus-within:ring-[#c77b1e]">
              <Search className="size-5 shrink-0" aria-hidden />
              <span className="sr-only">Search by place, property type or keyword</span>
              <input name="q" maxLength={80} placeholder="Suburb, city or keyword" className="min-h-12 w-full min-w-0 bg-transparent placeholder:text-mute focus:outline-none" />
            </label>
            <Button type="submit" className="!rounded-3xl">Search</Button>
          </form>

          <CategoryLinks current={undefined} href={(category) => searchHref({ category })} />

          <div className="mb-4 flex items-baseline justify-between gap-4"><h2 className="text-2xl">Newest homes</h2><Link className="py-2 text-sm font-medium underline" href="/search">See all homes</Link></div>
          {listings.length > 0 ? <ListingGrid listings={listings} actor={actor} eager={Boolean(actor)} /> : <p className="panel text-center text-mute">The first homes will appear here soon.</p>}
          <Link href="/areas" className="panel mt-8 block hover:bg-mist"><span className="block text-xl font-semibold">Discover a community</span><span className="mt-1 block leading-7 text-mute">Read and ask what it is like to live in a neighbourhood.</span></Link>
        </section>
      </main>
    </>
  );
}
