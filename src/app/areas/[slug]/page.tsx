import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { DiscussionForm } from "@/components/community-forms";
import { Header } from "@/components/header";
import Link from "@/components/link";
import { ListingGrid } from "@/components/listing-grid";
import { Pager, pageNumber } from "@/components/pager";
import { formatDate } from "@/lib/format";
import { getActor } from "@/server/auth/session";
import { AppError } from "@/server/errors";
import { getArea } from "@/server/services/community";

const load = cache((slug: string, page: number) => getArea(slug, page).catch((error) => {
  if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
  throw error;
}));
type Props = PageProps<"/areas/[slug]">;

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const area = await load((await params).slug, pageNumber((await searchParams).page));
  return { title: `${area.name}, ${area.city}` };
}

export default async function AreaPage({ params, searchParams }: Props) {
  const page = pageNumber((await searchParams).page);
  const [actor, area] = await Promise.all([getActor(), load((await params).slug, page)]);
  return (
    <>
      <Header actor={actor} />
      <main id="main" className="shell space-y-10 py-4">
        <div>
          <Link href="/areas" className="text-sm font-medium underline">Neighbourhoods</Link>
          <h1 className="mt-2 text-4xl">{area.name}</h1>
          <p className="mt-1 text-mute">{area.city}, {area.province}</p>
        </div>
        <section>
          <h2 className="mb-4 text-2xl">Homes in {area.name}</h2>
          {area.homes.length ? <ListingGrid listings={area.homes} actor={actor} eager /> : <p className="panel text-mute">There are no published homes here right now.</p>}
        </section>
        <section className="max-w-3xl space-y-4">
          <h2 className="text-2xl">Discussions</h2>
          {area.discussions.length === 0 && <p className="panel text-mute">Nobody has started a discussion about {area.name} yet.</p>}
          <ul className="space-y-3">
            {area.discussions.map((d) => (
              <li key={d.id}><Link href={`/areas/${area.slug}/${d.id}`} className="panel block !p-4 hover:bg-mist">
                <span className="block break-words font-medium">{d.title}</span>
                <span className="text-sm text-mute">{d.author}, {formatDate(d.createdAt)}, {d.comments} {d.comments === 1 ? "comment" : "comments"}{d.locked && ", locked"}</span>
              </Link></li>
            ))}
          </ul>
          <Pager page={page} pages={area.pages} href={(n) => `/areas/${area.slug}?page=${n}`} />
          {actor ? <DiscussionForm slug={area.slug} area={area.name} /> : <p><Link className="font-medium underline" href={`/login?next=${encodeURIComponent(`/areas/${area.slug}`)}`}>Log in to start a discussion</Link></p>}
          <p className="text-sm text-mute">Please follow the <Link className="underline" href="/legal/community-rules">community rules</Link>.</p>
        </section>
      </main>
    </>
  );
}
