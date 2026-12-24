import { redirect } from "next/navigation";
import { Header } from "@/components/header";
import { ListingRows } from "@/components/listing-rows";
import { ProviderTabs } from "@/components/provider-tabs";
import { ButtonLink } from "@/components/ui/button";
import { requireActor } from "@/server/auth/session";
import { listManaged } from "@/server/services/properties";

export const metadata = { title: "My listings" };

export default async function MyListingsPage() {
  const actor = await requireActor("/provide/listings");
  if (actor.providers.length === 0 && actor.memberships.length === 0) redirect("/provide/start");
  const [own, ...agencies] = await Promise.all([listManaged(actor), ...actor.memberships.map((m) => listManaged(actor, m.agencyId))]);
  return (
    <>
      <Header actor={actor} />
      <main id="main" className="shell py-4">
        <ProviderTabs />
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><h1 className="text-3xl">My listings</h1><ButtonLink href="/provide/listings/new">Add a listing</ButtonLink></div>
        <div className="space-y-8">
          {actor.providers.length > 0 && <ListingRows listings={own!} empty="You have no listings yet." />}
          {actor.memberships.map((m, i) => <section key={m.agencyId}><h2 className="mb-3 text-xl">{m.agencyName}</h2><ListingRows listings={agencies[i]!} empty="No listings are assigned to you yet." /></section>)}
        </div>
      </main>
    </>
  );
}
