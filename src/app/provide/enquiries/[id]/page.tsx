import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { Conversation } from "@/components/conversation";
import { Header } from "@/components/header";
import { ProviderTabs } from "@/components/provider-tabs";
import { requireActor } from "@/server/auth/session";
import { AppError } from "@/server/errors";
import { getEnquiry } from "@/server/services/enquiries";

export const metadata = { title: "Enquiry" };

export default async function EnquiryPage({ params }: PageProps<"/provide/enquiries/[id]">) {
  const { id } = await params;
  const actor = await requireActor(`/provide/enquiries/${id}`);
  if (!z.uuid().safeParse(id).success) notFound();
  const enquiry = await getEnquiry(actor, id).catch((error) => {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    throw error;
  });
  if (enquiry.side !== "provider") redirect(`/dashboard/enquiries/${id}`);
  return (
    <>
      <Header actor={actor} />
      <main id="main" className="shell py-4">
        <ProviderTabs />
        <Conversation enquiry={enquiry} />
    </main>
    </>
  );
}
