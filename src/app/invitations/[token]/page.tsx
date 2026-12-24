import { AuthShell } from "@/components/auth-shell";
import { ButtonLink } from "@/components/ui/button";
import { Notice } from "@/components/ui/field";
import { getActor, requireActor } from "@/server/auth/session";
import { getInvitation } from "@/server/services/agencies";
import { AcceptInvitation } from "./accept";

export const metadata = { title: "Agency invitation", referrer: "no-referrer" as const, robots: { index: false } };

export default async function InvitationPage({ params }: PageProps<"/invitations/[token]">) {
  const { token } = await params;
  const actor = await getActor();
  const invitation = await getInvitation(actor, token);
  if (!invitation) {
    return <AuthShell title="This invitation no longer works" intro="It may have expired, been cancelled or been used already. Ask the agency to send a new one."><ButtonLink href="/" className="w-full">Go to the home page</ButtonLink></AuthShell>;
  }
  const next = encodeURIComponent(`/invitations/${token}`);
  if (actor) await requireActor(`/invitations/${token}`); // asks for current consent when it is missing
  return (
    <AuthShell title={`Join ${invitation.agency.name}`} intro={`You have been invited as ${invitation.role === "AGENT" ? "an agent" : "a manager"}.`}>
      {!actor ? (
        <div className="space-y-3">
          <p className="leading-7">Use the email address that received the invitation.</p>
          <ButtonLink href={`/register?next=${next}`} arrow className="w-full">Create an account</ButtonLink>
          <ButtonLink href={`/login?next=${next}`} variant="quiet" className="w-full">Log in</ButtonLink>
        </div>
      ) : invitation.isForActor ? <AcceptInvitation token={token} />
        : <Notice tone="error">This invitation was sent to a different email address. You are logged in as {actor.email}. Log out, then open the link again.</Notice>}
    </AuthShell>
  );
}
