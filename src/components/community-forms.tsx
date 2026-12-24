"use client";
import { ThumbsUp } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";
import type { CommentPlace, ContentType } from "@/lib/community";
import { label } from "@/lib/format";
import { Button } from "./ui/button";
import { Field, Notice, SelectField, TextArea } from "./ui/field";
import { SubmitButton } from "./ui/submit-button";
import { formText, useSubmit } from "./use-submit";

/** One key per message: a retry cannot post it twice, and the next message gets a new key. */
function usePost() {
  const router = useRouter();
  const [requestKey, setKey] = useState(() => crypto.randomUUID());
  const submit = useSubmit();
  async function post(form: HTMLFormElement, url: string, body: object) {
    const sent = await submit.send<{ id: string }>(url, "POST", { ...body, requestKey });
    if (!sent) return null;
    form.reset();
    setKey(crypto.randomUUID());
    router.refresh();
    return sent;
  }
  return { ...submit, post };
}

export function ReviewForm({ reference }: { reference: string }) {
  const { busy, problem, fields, post } = usePost();
  return (
    <form method="post" noValidate className="panel space-y-4" onSubmit={(e) => {
      e.preventDefault();
      const data = new FormData(e.currentTarget);
      void post(e.currentTarget, `/api/properties/${reference}/reviews`, { rating: Number(data.get("rating")), text: formText(data, "text") });
    }}>
      <h3 className="text-lg">Write a review</h3>
      {problem && !fields.text && !fields.rating && <Notice tone="error">{problem}</Notice>}
      <fieldset aria-describedby={fields.rating ? "rating-error" : undefined}>
        <legend className="mb-1 text-sm font-medium">Your rating out of 5</legend>
        <div className="flex gap-2">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="grid size-12 cursor-pointer place-items-center rounded-full border border-line font-medium has-checked:bg-ink has-checked:text-white has-focus-visible:ring-3 has-focus-visible:ring-[#c77b1e]">
              <input type="radio" name="rating" value={n} className="sr-only" />{n}
            </label>
          ))}
        </div>
        {fields.rating && <p id="rating-error" className="mt-1.5 text-sm text-danger">{fields.rating}</p>}
      </fieldset>
      <TextArea label="Your review" name="text" maxLength={2000} error={fields.text} hint="Write about what you saw yourself. Leave out names, phone numbers and exact addresses." style={{ minHeight: "7rem" }} />
      <SubmitButton disabled={busy}>{busy ? "Posting" : "Post review"}</SubmitButton>
    </form>
  );
}

export function DiscussionForm({ slug, area }: { slug: string; area: string }) {
  const router = useRouter();
  const { busy, problem, fields, post } = usePost();
  return (
    <form method="post" noValidate className="panel space-y-4" onSubmit={async (e) => {
      e.preventDefault();
      const data = new FormData(e.currentTarget);
      const sent = await post(e.currentTarget, `/api/areas/${slug}/discussions`, { title: formText(data, "title"), text: formText(data, "text") });
      if (sent) router.push(`/areas/${slug}/${sent.id}`);
    }}>
      <h3 className="text-lg">Start a discussion about {area}</h3>
      {problem && !fields.text && !fields.title && <Notice tone="error">{problem}</Notice>}
      <Field label="Title" name="title" maxLength={120} error={fields.title} />
      <TextArea label="What would you like to ask or share?" name="text" maxLength={4000} error={fields.text} style={{ minHeight: "7rem" }} />
      <SubmitButton disabled={busy}>{busy ? "Posting" : "Start discussion"}</SubmitButton>
    </form>
  );
}

export function CommentForm({ on, id, parentId = null, name, asProvider = false }: { on: CommentPlace; id: string; parentId?: string | null; name: string; asProvider?: boolean }) {
  const { busy, problem, fields, post } = usePost();
  const [open, setOpen] = useState(false);
  const verb = parentId ? "Reply" : asProvider ? "Respond as the provider" : "Comment";
  if (!open) return <button type="button" onClick={() => setOpen(true)} className="min-h-11 px-1 text-sm font-medium underline">{verb}<span className="sr-only"> to {name}</span></button>;
  return (
    <form method="post" noValidate className="w-full space-y-3 rounded-2xl bg-paper p-4" onSubmit={async (e) => {
      e.preventDefault();
      const sent = await post(e.currentTarget, "/api/comments", { on, id, parentId, text: formText(new FormData(e.currentTarget), "text") });
      if (sent) setOpen(false);
    }}>
      {problem && !fields.text && <Notice tone="error">{problem}</Notice>}
      <TextArea autoFocus id={`text-${parentId ?? id}`} label={parentId ? `Your reply to ${name}` : "Your comment"} name="text" maxLength={1000} error={fields.text} style={{ minHeight: "5rem" }} />
      <div className="flex flex-wrap gap-3"><SubmitButton disabled={busy}>{busy ? "Posting" : `Post ${parentId ? "reply" : "comment"}`}</SubmitButton><Button variant="quiet" onClick={() => setOpen(false)}>Cancel</Button></div>
    </form>
  );
}

export function PostActions({ type, id, name, helpful, voted, isMine, signedIn }: { type: ContentType; id: string; name: string; helpful: number; voted: boolean; isMine: boolean; signedIn: boolean }) {
  const router = useRouter();
  const path = usePathname();
  const { busy, problem, fields, send } = useSubmit();
  const [voting, setVoting] = useState(false);
  const [report, setReport] = useState<"closed" | "open" | "sent">("closed");
  const askToLogIn = () => router.push(`/login?next=${encodeURIComponent(path)}`);
  const link = "min-h-11 px-1 text-sm font-medium underline";

  async function vote() {
    if (!signedIn) return askToLogIn();
    setVoting(true);
    await api(`/api/content/${type}/${id}/helpful`, voted ? "DELETE" : "PUT", {});
    router.refresh();
    setVoting(false);
  }
  if (isMine) return <span className="text-sm text-mute">{helpful > 0 && `${helpful} found this helpful`}</span>;
  return (
    <>
      <button type="button" disabled={voting} aria-pressed={voted} onClick={vote} className={`flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-medium ${voted ? "bg-ink text-white" : "bg-mist"}`}>
        <ThumbsUp className="size-4" aria-hidden />Helpful{helpful > 0 && ` (${helpful})`}<span className="sr-only"> post by {name}</span>
      </button>
      {report === "closed" && <button type="button" onClick={() => (signedIn ? setReport("open") : askToLogIn())} className={link}>Report<span className="sr-only"> the post by {name}</span></button>}
      {report === "sent" && <p role="status" className="text-sm text-mute">Thank you. A moderator will look at it.</p>}
      {report === "open" && (
        <form method="post" noValidate className="w-full space-y-3 rounded-2xl bg-paper p-4" onSubmit={async (e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          if (await send("/api/reports", "POST", { type, id, reason: formText(data, "reason"), details: formText(data, "details") })) setReport("sent");
        }}>
          {problem && !fields.reason && <Notice tone="error">{problem}</Notice>}
          <SelectField id={`reason-${id}`} label="What is wrong with it?" name="reason" defaultValue="" error={fields.reason}>
            <option value="" disabled>Choose a reason</option>
            {["SPAM", "ABUSE", "PRIVATE_INFORMATION", "FALSE_INFORMATION", "OTHER"].map((r) => <option key={r} value={r}>{label(r)}</option>)}
          </SelectField>
          <Field id={`details-${id}`} label="More details (optional)" name="details" maxLength={1000} error={fields.details} />
          <div className="flex flex-wrap gap-3"><SubmitButton disabled={busy}>{busy ? "Sending" : "Send report"}</SubmitButton><Button variant="quiet" onClick={() => setReport("closed")}>Cancel</Button></div>
        </form>
      )}
    </>
  );
}

export function AppealForm({ actionId }: { actionId: string }) {
  const router = useRouter();
  const { busy, problem, fields, send } = useSubmit();
  return (
    <form method="post" noValidate className="mt-3 space-y-3" onSubmit={async (e) => {
      e.preventDefault();
      if (await send(`/api/moderation-actions/${actionId}/appeal`, "POST", { text: formText(new FormData(e.currentTarget), "text") })) router.refresh();
    }}>
      {problem && !fields.text && <Notice tone="error">{problem}</Notice>}
      <TextArea id={`appeal-${actionId}`} label="Do you disagree? Say why" name="text" maxLength={1000} error={fields.text} hint="A different moderator will look at your appeal." style={{ minHeight: "5rem" }} />
      <SubmitButton disabled={busy}>{busy ? "Sending" : "Send appeal"}</SubmitButton>
    </form>
  );
}
