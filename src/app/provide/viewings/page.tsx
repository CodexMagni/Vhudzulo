import { Header } from "@/components/header";
import { ProviderTabs } from "@/components/provider-tabs";
import { pageNumber } from "@/components/pager";
import { ViewingList } from "@/components/viewing-list";
import { requireActor } from "@/server/auth/session";
import { listViewings } from "@/server/services/viewings";

export const metadata = { title: "Viewings received" };

export default async function ViewingsPage({ searchParams }: PageProps<"/provide/viewings">) {
  const page = pageNumber((await searchParams).page);
  const actor = await requireActor("/provide/viewings");
  return (
    <>
      <Header actor={actor} />
      <main id="main" className="shell py-4">
        <ProviderTabs />
      <h1 className="mb-5 text-3xl">Viewings received</h1>
      <ViewingList side="provider" page={page} data={await listViewings(actor, "provider", page)} />
    </main>
    </>
  );
}
