"use client";
import { Field, Notice, SelectField } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { formText, useSubmit } from "@/components/use-submit";

export function SeekerForm({ provinces, initial }: { provinces: { id: string; name: string }[]; initial: { phone: string; lookingFor: string; lookingInId: string } }) {
  const { busy, problem, fields, send } = useSubmit();
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const done = await send("/api/me/welcome", "POST", { phone: formText(form, "phone"), lookingFor: formText(form, "lookingFor") || null, lookingInId: formText(form, "lookingInId") || null });
    if (done) window.location.assign("/dashboard");
  }
  return (
    <form method="post" onSubmit={submit} noValidate className="panel space-y-4">
      {problem && <Notice tone="error">{problem}</Notice>}
      <SelectField label="I want to" name="lookingFor" defaultValue={initial.lookingFor} error={fields.lookingFor}>
        <option value="">Buy or rent, I am not sure yet</option><option value="SALE">Buy</option><option value="RENT">Rent</option><option value="DEVELOPMENT">Buy in a new development</option>
      </SelectField>
      <SelectField label="Where?" name="lookingInId" defaultValue={initial.lookingInId} error={fields.lookingInId}>
        <option value="">Anywhere in South Africa</option>{provinces.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </SelectField>
      <Field label="Phone number (optional)" name="phone" type="tel" autoComplete="tel" defaultValue={initial.phone} error={fields.phone} hint="Never shown publicly." />
      <SubmitButton arrow disabled={busy} className="w-full">{busy ? "Saving" : "Finish"}</SubmitButton>
    </form>
  );
}
