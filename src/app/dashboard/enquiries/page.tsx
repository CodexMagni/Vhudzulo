import { EnquiryList } from "@/components/conversation";
import { pageNumber } from "@/components/pager";
import { requireActor } from "@/server/auth/session";
import { listEnquiries } from "@/server/services/enquiries";

export const metadata = { title: "Enquiries" };

export default async function EnquiriesPage({ searchParams }: PageProps<"/dashboard/enquiries">) {
  const page = pageNumber((await searchParams).page);
  const actor = await requireActor("/dashboard/enquiries");
  return (
    <>
      <h1 className="mb-5 text-3xl">Enquiries</h1>
      <EnquiryList side="seeker" page={page} data={await listEnquiries(actor, "seeker", page)} />
    </>
  );
}
