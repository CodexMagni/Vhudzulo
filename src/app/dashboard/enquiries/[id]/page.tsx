import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { Conversation } from "@/components/conversation";
import { requireActor } from "@/server/auth/session";
import { AppError } from "@/server/errors";
import { getEnquiry } from "@/server/services/enquiries";

export const metadata = { title: "Enquiry" };

export default async function EnquiryPage({ params }: PageProps<"/dashboard/enquiries/[id]">) {
  const { id } = await params;
  const actor = await requireActor(`/dashboard/enquiries/${id}`);
  if (!z.uuid().safeParse(id).success) notFound();
  const enquiry = await getEnquiry(actor, id).catch((error) => {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    throw error;
  });
  if (enquiry.side !== "seeker") redirect(`/provide/enquiries/${id}`);
  return <Conversation enquiry={enquiry} />;
}
