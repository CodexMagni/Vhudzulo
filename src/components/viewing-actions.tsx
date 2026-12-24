"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ViewingAction } from "@/lib/viewings";
import { Button } from "./ui/button";
import { Field, Notice } from "./ui/field";
import { SubmitButton } from "./ui/submit-button";
import { formText, useSubmit } from "./use-submit";

const LABEL: Record<ViewingAction, string> = {
  confirm: "Confirm this time", reschedule: "Suggest another time", decline: "Decline", cancel: "Cancel viewing", complete: "It took place", no_show: "They did not come", attended: "Yes, I was there",
};

export function ViewingActions({ id, title, status, actions }: { id: string; title: string; status: string; actions: ViewingAction[] }) {
  const router = useRouter();
  const { busy, problem, fields, send } = useSubmit();
  const [form, setForm] = useState<"reschedule" | "decline" | "cancel" | null>(null);
  if (actions.length === 0) return null;

  async function change(body: object) {
    if (await send(`/api/viewings/${id}`, "PATCH", body)) router.refresh();
  }
  return (
    <div className="mt-4 space-y-4">
      {problem && !fields.time && <Notice tone="error">{problem}</Notice>}
      {form ? (
        <form method="post" noValidate className="space-y-4 rounded-2xl bg-paper p-4" onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          void change({ action: form, note: formText(data, "note"), ...(form === "reschedule" && { time: formText(data, "time") }) });
        }}>
          {form === "reschedule" && <Field id={`time-${id}`} label="New date and time" name="time" type="datetime-local" error={fields.time} hint="South African time." />}
          <Field id={`note-${id}`} label="Note to the other person (optional)" name="note" maxLength={500} error={fields.note} />
          <div className="flex flex-wrap gap-3">
            <SubmitButton variant={form === "reschedule" ? "primary" : "danger"} disabled={busy}>{form === "reschedule" ? "Send new time" : form === "decline" ? "Decline request" : "Yes, cancel viewing"}</SubmitButton>
            <Button variant="quiet" disabled={busy} onClick={() => setForm(null)}>Go back</Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap gap-3">
          {actions.map((a) => (
            <Button key={a} variant={a === "confirm" || a === "complete" || a === "attended" ? "primary" : "quiet"} disabled={busy}
              onClick={() => (a === "reschedule" || a === "decline" || a === "cancel" ? setForm(a) : change({ action: a, note: "" }))}>
              {a === "confirm" && status === "RESCHEDULED" ? "Accept new time" : LABEL[a]}<span className="sr-only"> for {title}</span>
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}
