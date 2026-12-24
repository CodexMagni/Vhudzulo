"use client";
import { useRouter } from "next/navigation";
import { Notice, TextArea } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { formText, useSubmit } from "@/components/use-submit";
import type { DecisionInput } from "@/lib/validation/moderation";

type Decision = DecisionInput["decision"];
const TEXT: Record<Decision, string> = { APPROVED: "Approve and publish", CHANGES_REQUESTED: "Ask for changes", REJECTED: "Reject", SUSPENDED: "Suspend, and hide it from the public", RESTORED: "Restore, and make it public again" };

export function DecisionForm({ id, basedOn, options }: { id: string; basedOn: string; options: Decision[] }) {
  const router = useRouter();
  const { busy, problem, fields, send } = useSubmit();
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (await send(`/api/staff/listings/${id}/decision`, "POST", { decision: formText(form, "decision"), reason: formText(form, "reason"), basedOn })) {
      router.refresh();
      window.scrollTo({ top: 0 });
    }
  }
  return (
    <form method="post" onSubmit={submit} noValidate className="space-y-4">
      {problem && !fields.reason && <Notice tone="error">{fields.decision ? "Choose a decision." : problem}</Notice>}
      <fieldset>
        <legend className="mb-1 text-sm font-medium">Decision</legend>
        {options.map((o) => <label key={o} className="flex min-h-11 cursor-pointer items-center gap-3"><input type="radio" name="decision" value={o} className="size-5 accent-ink" />{TEXT[o]}</label>)}
      </fieldset>
      <TextArea label="Reason" name="reason" maxLength={1000} hint="The provider sees this. Say exactly what is wrong or right." error={fields.reason} style={{ minHeight: "7rem" }} />
      <SubmitButton disabled={busy} className="w-full">{busy ? "Saving" : "Save decision"}</SubmitButton>
    </form>
  );
}
