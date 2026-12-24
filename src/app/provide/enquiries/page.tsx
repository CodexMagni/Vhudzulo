import { EnquiryList } from "@/components/conversation";
import { Header } from "@/components/header";
import { ProviderTabs } from "@/components/provider-tabs";
import { pageNumber } from "@/components/pager";
import { requireActor } from "@/server/auth/session";
import { listEnquiries } from "@/server/services/enquiries";

export const metadata = { title: "Enquiries received" };

export default async function EnquiriesPage({ searchParams }: PageProps<"/provide/enquiries">) {
  const page = pageNumber((await searchParams).page);
  const actor = await requireActor("/provide/enquiries");
  return (
    <>
      <Header actor={actor} />
      <main id="main" className="shell py-4">
        <ProviderTabs />
      <h1 className="mb-5 text-3xl">Enquiries received</h1>
      <EnquiryList side="provider" page={page} data={await listEnquiries(actor, "provider", page)} />
    </main>
    </>
  );
}
