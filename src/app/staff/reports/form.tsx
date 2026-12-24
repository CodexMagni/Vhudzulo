"use client";
import { useRouter } from "next/navigation";
import { Notice, TextArea } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { formText, useSubmit } from "@/components/use-submit";
import type { ModerationActionType } from "@/generated/prisma/enums";

const TEXT: Record<ModerationActionType, string> = {
  NO_ACTION: "Take no action", WARN: "Warn the author, and leave it public", HIDE: "Hide it", REMOVE: "Remove it",
  LOCK: "Lock the discussion, so nobody can add comments", ESCALATE: "Pass to an administrator", RESTORE: "Accept the appeal, and undo the first decision",
};

export function ReportForm({ id, isAppeal, options }: { id: string; isAppeal: boolean; options: ModerationActionType[] }) {
  const router = useRouter();
  const { busy, problem, fields, send } = useSubmit();
  return (
    <form method="post" noValidate className="mt-4 space-y-4 border-t border-mist pt-4" onSubmit={async (e) => {
      e.preventDefault();
      const data = new FormData(e.currentTarget);
      if (await send(`/api/staff/reports/${id}/action`, "POST", { action: formText(data, "action"), reason: formText(data, "reason") })) router.refresh();
    }}>
      {problem && !fields.reason && <Notice tone="error">{fields.action ?? problem}</Notice>}
      <fieldset>
        <legend className="mb-1 text-sm font-medium">Decision</legend>
        {options.map((o) => <label key={o} className="flex min-h-11 cursor-pointer items-center gap-3"><input type="radio" name="action" value={o} className="size-5 accent-ink" />{isAppeal && o === "NO_ACTION" ? "Refuse the appeal, and keep the first decision" : TEXT[o]}</label>)}
      </fieldset>
      <TextArea id={`reason-${id}`} label="Reason" name="reason" maxLength={1000} error={fields.reason} hint="The author sees this when the decision affects them." style={{ minHeight: "5rem" }} />
      <SubmitButton disabled={busy}>{busy ? "Saving" : "Save decision"}</SubmitButton>
    </form>
  );
}
