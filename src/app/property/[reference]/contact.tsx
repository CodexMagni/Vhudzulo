"use client";
import { CalendarDays, MessageSquare } from "lucide-react";
import Link from "@/components/link";
import { useState } from "react";
import { Field, Notice, TextArea } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { formText, useSubmit } from "@/components/use-submit";

type Kind = "enquiries" | "viewings";

export function ContactPanel({ reference, provider }: { reference: string; provider: string }) {
  const [kind, setKind] = useState<Kind | null>(null);
  const button = (value: Kind, text: string, Icon: typeof CalendarDays) => (
    <button type="button" aria-expanded={kind === value} onClick={() => setKind(kind === value ? null : value)}
      className={`flex min-h-14 flex-1 items-center justify-center gap-3 rounded-2xl px-4 font-medium ${kind === value ? "bg-white/20 ring-1 ring-white" : "bg-white text-ink"}`}><Icon className="size-5" aria-hidden />{text}</button>
  );
  return (
    <section aria-label="Contact" className="mt-6">
      <div className="flex flex-wrap gap-3">{button("viewings", "Request a viewing", CalendarDays)}{button("enquiries", "Send an enquiry", MessageSquare)}</div>
      {kind && <ContactForm key={kind} kind={kind} reference={reference} provider={provider} />}
    </section>
  );
}

function ContactForm({ kind, reference, provider }: { kind: Kind; reference: string; provider: string }) {
  const { busy, problem, fields, send } = useSubmit();
  // One key for this form, so a retry after a lost connection cannot send it twice.
  const [requestKey] = useState(() => crypto.randomUUID());
  const [id, setId] = useState("");
  const viewing = kind === "viewings";

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const sent = await send<{ id: string }>(`/api/properties/${reference}/${kind}`, "POST", viewing
      ? { preferredTime: formText(form, "preferredTime"), note: formText(form, "note"), requestKey }
      : { message: formText(form, "message"), requestKey });
    if (sent) setId(sent.id);
  }
  if (id) {
    return (
      <div role="status" className="mt-4 rounded-3xl bg-white p-6 text-ink">
        <p className="text-lg font-medium">{viewing ? "Your viewing request has been sent." : "Your enquiry has been sent."}</p>
        <p className="mt-1 leading-7 text-mute">{provider} will answer on Vhudzulo, and we will email you.</p>
        <Link className="mt-3 inline-block py-2 font-medium underline" href={viewing ? "/dashboard/viewings" : `/dashboard/enquiries/${id}`}>{viewing ? "See your viewings" : "See your enquiry"}</Link>
      </div>
    );
  }
  return (
    <form method="post" onSubmit={submit} noValidate className="mt-4 space-y-4 rounded-3xl bg-white p-6 text-ink">
      {problem && Object.keys(fields).length === 0 && <Notice tone="error">{problem}</Notice>}
      {viewing ? <>
        <Field label="Preferred date and time" name="preferredTime" type="datetime-local" error={fields.preferredTime} hint="South African time. The provider confirms or suggests another time." />
        <Field label="Note (optional)" name="note" maxLength={500} error={fields.note} />
      </> : <TextArea label="Your message" name="message" maxLength={2000} error={fields.message} hint="Your name is shared with the provider. Your email address and phone number are not." />}
      <SubmitButton arrow disabled={busy} className="w-full">{busy ? "Sending" : viewing ? "Send request" : "Send enquiry"}</SubmitButton>
    </form>
  );
}
