import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { getActor } from "@/server/auth/session";
import { hasCurrentConsent } from "@/server/services/consent";
import { AcceptForm } from "./form";

export const metadata = { title: "Accept our terms" };

export default async function AcceptTermsPage() {
  const actor = await getActor();
  if (!actor) redirect("/login");
  if (await hasCurrentConsent(actor.userId)) redirect("/dashboard");
  return <AuthShell title="Our terms have changed" intro="Read and accept the current version to keep using your account."><AcceptForm /></AuthShell>;
}
