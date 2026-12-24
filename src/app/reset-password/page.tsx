import { AuthShell } from "@/components/auth-shell";
import { ButtonLink } from "@/components/ui/button";
import { Notice } from "@/components/ui/field";
import { ResetForm } from "./form";

export const metadata = { title: "Choose a new password", referrer: "no-referrer" as const };

export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  const { token, error } = await searchParams;
  if (typeof token !== "string" || error) {
    return (
      <AuthShell title="This link no longer works">
        <Notice tone="error">Reset links work once, for 1 hour.</Notice>
        <ButtonLink href="/forgot-password" arrow className="mt-4 w-full">Send a new link</ButtonLink>
      </AuthShell>
    );
  }
  return <AuthShell title="Choose a new password" intro="You will be signed out on every device."><ResetForm token={token} /></AuthShell>;
}
