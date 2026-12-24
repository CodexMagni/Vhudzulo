"use client";
import { useRouter } from "next/navigation";
import { Notice, TextArea } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { formText, useSubmit } from "@/components/use-submit";

/** Suspends or restores a person or an agency, always with a reason. */
export function StatusForm({ kind, id, name, suspended }: { kind: "users" | "agencies"; id: string; name: string; suspended: boolean }) {
  const router = useRouter();
  const { busy, problem, fields, send } = useSubmit();
  const verb = suspended ? "Restore" : "Suspend";
  return (
    <details className="mt-1">
      <summary className="inline-block min-h-11 cursor-pointer py-2 text-sm font-medium underline">{verb}<span className="sr-only"> {name}</span></summary>
      <form method="post" noValidate className="max-w-xl space-y-3 rounded-2xl bg-paper p-4" onSubmit={async (e) => {
        e.preventDefault();
        if (await send(`/api/staff/${kind}/${id}/status`, "PUT", { suspended: !suspended, reason: formText(new FormData(e.currentTarget), "reason") })) router.refresh();
      }}>
        <p className="text-sm leading-6">{suspended ? "Their published listings become public again." : kind === "users" ? "This signs them out everywhere, blocks login and takes their private listings off the site." : "This takes the agency's listings off the site and closes its agency area to all members."}</p>
        {problem && !fields.reason && <Notice tone="error">{problem}</Notice>}
        <TextArea id={`reason-${id}`} label="Reason" name="reason" maxLength={1000} error={fields.reason} hint="Kept in the audit records." style={{ minHeight: "5rem" }} />
        <SubmitButton variant={suspended ? "primary" : "danger"} disabled={busy}>{busy ? "Saving" : `${verb} ${name}`}</SubmitButton>
      </form>
    </details>
  );
}
