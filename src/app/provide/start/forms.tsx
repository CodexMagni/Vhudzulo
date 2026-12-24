"use client";
import Link from "@/components/link";
import { Check, Field, Notice } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { formText, useSubmit } from "@/components/use-submit";
import { LEGAL_VERSIONS } from "@/lib/legal";
import type { PROVIDER_TYPES } from "@/lib/validation/provider";

const terms = (form: FormData) => ({ acceptTerms: form.get("acceptTerms") === "on", termsVersion: LEGAL_VERSIONS.PROVIDER_TERMS });

function Terms({ error }: { error?: string }) {
  return <Check name="acceptTerms" error={error}>I accept the <Link className="font-medium underline" href="/legal/provider-terms" target="_blank">provider terms</Link>.</Check>;
}

export function ProviderForm({ type, name }: { type: (typeof PROVIDER_TYPES)[number]; name: string }) {
  const { busy, problem, fields, send } = useSubmit();
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const done = await send("/api/providers", "POST", { type, displayName: formText(form, "displayName"), contactPhone: formText(form, "contactPhone"), ...terms(form) });
    if (done) window.location.assign("/provide/listings/new");
  }
  return (
    <form method="post" onSubmit={submit} noValidate className="space-y-4">
      {problem && <Notice tone="error">{problem}</Notice>}
      <Field label={type === "DEVELOPER" ? "Company or project name" : "Name shown on your listings"} name="displayName" defaultValue={type === "DEVELOPER" ? "" : name} error={fields.displayName} hint="People see this on your listings." />
      <Field label="Phone number (optional)" name="contactPhone" type="tel" autoComplete="tel" error={fields.contactPhone} hint="Never shown publicly. People contact you through enquiries." />
      <Terms error={fields.acceptTerms} />
      <SubmitButton arrow disabled={busy} className="w-full">Continue</SubmitButton>
    </form>
  );
}

export function AgencyForm() {
  const { busy, problem, fields, send } = useSubmit();
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const agency = await send<{ id: string }>("/api/agencies", "POST", {
      name: formText(form, "name"), registrationNumber: formText(form, "registrationNumber"),
      certificateNumber: formText(form, "certificateNumber"), certificateExpiry: formText(form, "certificateExpiry"), ...terms(form),
    });
    if (agency) window.location.assign(`/agency/${agency.id}`);
  }
  return (
    <form method="post" onSubmit={submit} noValidate className="space-y-4">
      {problem && <Notice tone="error">{problem}</Notice>}
      <Field label="Agency name" name="name" autoComplete="organization" error={fields.name} />
      <Field label="Company registration number (optional)" name="registrationNumber" error={fields.registrationNumber} />
      <Field label="Fidelity Fund Certificate number" name="certificateNumber" error={fields.certificateNumber} hint="Shown as “Certificate details provided”. Vhudzulo does not check it." />
      <Field label="Certificate expiry date" name="certificateExpiry" type="date" error={fields.certificateExpiry} />
      <Terms error={fields.acceptTerms} />
      <SubmitButton arrow disabled={busy} className="w-full">Create agency</SubmitButton>
    </form>
  );
}
