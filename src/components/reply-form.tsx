"use client";
import { useRouter } from "next/navigation";
import { Notice, TextArea } from "./ui/field";
import { SubmitButton } from "./ui/submit-button";
import { formText, useSubmit } from "./use-submit";

export function ReplyForm({ enquiryId }: { enquiryId: string }) {
  const router = useRouter();
  const { busy, problem, fields, send } = useSubmit();
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (await send(`/api/enquiries/${enquiryId}/replies`, "POST", { message: formText(new FormData(form), "message") })) {
      form.reset();
      router.refresh();
    }
  }
  return (
    <form method="post" onSubmit={submit} noValidate className="panel space-y-4">
      {problem && !fields.message && <Notice tone="error">{problem}</Notice>}
      <TextArea label="Your reply" name="message" maxLength={2000} error={fields.message} style={{ minHeight: "7rem" }} />
      <SubmitButton disabled={busy}>{busy ? "Sending" : "Send reply"}</SubmitButton>
    </form>
  );
}
