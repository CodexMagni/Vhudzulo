import Image from "next/image";
import Link from "@/components/link";
import { CategoryLinks } from "@/components/category-links";
import { Header } from "@/components/header";
import { ListingGrid } from "@/components/listing-grid";
import { TypeLinks } from "@/components/type-links";
import { ButtonLink } from "@/components/ui/button";
import { searchHref } from "@/lib/validation/search";
import { getActor } from "@/server/auth/session";
import { listPublished } from "@/server/services/properties";

export default async function HomePage() {
  const [actor, listings] = await Promise.all([getActor(), listPublished()]);

  return (
    <>
      <Header actor={actor} finding />
      <main id="main">
        <section className={`shell relative md:py-6 ${actor ? "max-md:hidden" : ""}`}>
          <div className="relative flex min-h-[34rem] flex-col justify-end pb-6 md:min-h-[max(24rem,52vh)] md:justify-center md:pb-0">
            <div className="hero-fade absolute -right-5 top-0 h-80 w-[92%] md:right-0 md:h-full md:w-[60%] md:rounded-r-3xl">
              <Image src="/home.webp" alt="" fill preload sizes="(min-width: 768px) 60vw, 92vw" className="object-cover object-[50%_58%] md:rounded-3xl" />
            </div>
            <div className="relative max-w-lg xl:max-w-2xl">
              <h1 className="text-[1.8rem] leading-tight sm:text-4xl lg:text-[2.6rem] xl:text-[3.4rem]"><span className="block">Find a Place.</span> <span className="block">Discover a Community.</span></h1>
              <p className="mt-4 max-w-sm text-lg leading-7 text-mute">Homes to buy and rent across South Africa, from agencies and private owners.</p>
              <ButtonLink href="#homes" arrow className="mt-7 w-full md:hidden">Start searching</ButtonLink>
            </div>
          </div>
        </section>

        <TypeLinks current={undefined} href={(type) => searchHref({ type })} />
        <section id="homes" className="shell scroll-mt-4" aria-label="Homes">
          <div className="py-4"><CategoryLinks current={undefined} href={(category) => searchHref({ category })} /></div>

          <div className="mb-4 flex items-baseline justify-between gap-4"><h2 className="text-2xl">Newest homes</h2><Link className="py-2 text-sm font-medium underline" href="/search">See all homes</Link></div>
          {listings.length > 0 ? <ListingGrid listings={listings} actor={actor} eager={Boolean(actor)} /> : <p className="panel text-center leading-7 text-mute">No homes yet. <Link className="font-medium text-ink underline" href="/provide/start">Be the first to advertise one</Link>.</p>}
          <Link href="/areas" className="panel mt-8 block hover:bg-mist"><span className="block text-xl font-semibold">Discover a community</span><span className="mt-1 block leading-7 text-mute">Read and ask what it is like to live in a neighbourhood.</span></Link>
        </section>
      </main>
    </>
  );
}
