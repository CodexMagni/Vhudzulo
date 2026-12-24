import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Header } from "@/components/header";
import { ListingGrid } from "@/components/listing-grid";
import { getActor } from "@/server/auth/session";
import { AppError } from "@/server/errors";
import { getPublicAgency } from "@/server/services/agencies";

const load = cache((slug: string) => getPublicAgency(slug).catch((error) => {
  if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
  throw error;
}));

export async function generateMetadata({ params }: PageProps<"/agencies/[slug]">): Promise<Metadata> {
  return { title: (await load((await params).slug)).name };
}

export default async function PublicAgencyPage({ params }: PageProps<"/agencies/[slug]">) {
  const agency = await load((await params).slug);
  const actor = await getActor();
  return (
    <>
      <Header actor={actor} />
      <main id="main" className="shell py-6">
        <h1 className="text-4xl">{agency.name}</h1>
        {agency.certificateProvided && <p className="mt-3 max-w-xl leading-7 text-mute"><strong className="text-ink">Certificate details provided.</strong> The agency entered its Fidelity Fund Certificate details. Vhudzulo has not checked them.</p>}
        <h2 className="mb-4 mt-8 text-2xl">Homes from this agency</h2>
        {agency.listings.length ? <ListingGrid listings={agency.listings} actor={actor} /> : <p className="panel text-mute">This agency has no published homes right now.</p>}
      </main>
    </>
  );
}
