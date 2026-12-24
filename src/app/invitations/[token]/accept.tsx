"use client";
import Link from "@/components/link";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/field";
import { useSubmit } from "@/components/use-submit";

export function AcceptInvitation({ token }: { token: string }) {
  const { busy, problem, send } = useSubmit();
  return (
    <div className="space-y-4">
      {problem && <Notice tone="error">{problem}</Notice>}
      <Button arrow disabled={busy} className="w-full" onClick={async () => {
        const joined = await send<{ agencyId: string }>(`/api/invitations/${encodeURIComponent(token)}/accept`, "POST");
        if (joined) window.location.assign(`/agency/${joined.agencyId}`);
      }}>Accept and join</Button>
      <p className="text-sm text-mute">By joining you accept the <Link className="underline" href="/legal/provider-terms" target="_blank">provider terms</Link>.</p>
    </div>
  );
}
