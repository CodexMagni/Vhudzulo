"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { SuburbSelect } from "@/components/suburb-select";
import { Button } from "@/components/ui/button";
import { Check, Field, Notice, SelectField, TextArea } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { api } from "@/lib/api";
import { label } from "@/lib/format";
import { listingSchema, MIN_DESCRIPTION, PROPERTY_TYPES, RENTAL_PERIODS, type ListingInput } from "@/lib/validation/listing";
import type { ListingChoices } from "@/server/services/listings";

type Props = {
  id: string; published: boolean; canEdit: boolean; canSubmit: boolean; categories: ListingInput["category"][]; missing: string[];
  values: ListingInput; choices: ListingChoices; members: { id: string; name: string }[];
};
const number = { setValueAs: (v: unknown) => (v === "" || v === null ? null : Number(String(v).replace(/\s/g, ""))) };
const MATERIAL = ["price", "rentalPeriod", "category", "suburbId", "privateAddress"] as const;

export function ListingEditor({ id, published, canEdit, canSubmit, categories, missing, values, choices, members }: Props) {
  const router = useRouter();
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const { register, handleSubmit, setValue, setError, reset, control, formState: { errors, isSubmitting, isDirty, dirtyFields } } = useForm<ListingInput>({ resolver: zodResolver(listingSchema), defaultValues: values });
  const category = useWatch({ control, name: "category" });

  const save = handleSubmit(async (input) => {
    setResult(null);
    const material = MATERIAL.some((name) => dirtyFields[name]);
    if (published && material && !window.confirm("Changing the price, location or category sends this listing back for review. It will not be public until it is approved. Continue?")) return;
    const response = await api<{ returnedToReview: boolean }>(`/api/properties/${id}`, "PATCH", input);
    if (response.ok) {
      reset(input);
      setResult({ ok: true, text: response.data.returnedToReview ? "Saved. The listing is waiting for review again." : "Your changes have been saved." });
      router.refresh();
      return;
    }
    for (const [name, message] of Object.entries(response.fields)) if (name in values) setError(name as keyof ListingInput, { message });
    setResult({ ok: false, text: response.message });
  }, () => setResult({ ok: false, text: "Check the highlighted fields." }));

  async function submit() {
    setResult(null);
    const response = await api(`/api/properties/${id}/submit`, "POST", {});
    if (response.ok) { router.refresh(); window.scrollTo({ top: 0 }); }
    else setResult({ ok: false, text: response.message });
  }

  const groups = [...new Set(choices.features.map((f) => f.group))];
  return (
    <div className="space-y-5">
      <form method="post" onSubmit={save} noValidate>
        <fieldset disabled={!canEdit} className="space-y-5">
          <legend className="sr-only">Listing details</legend>
          <section className="panel space-y-4">
            <h2 className="text-xl">Basics</h2>
            <Field label="Title" maxLength={100} error={errors.title?.message} {...register("title")} />
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField label="Category" error={errors.category?.message} {...register("category", { onChange: (e) => setValue("rentalPeriod", e.target.value === "RENT" ? "MONTH" : null, { shouldDirty: true }) })}>
                {categories.map((c) => <option key={c} value={c}>{{ SALE: "For sale", RENT: "To rent", DEVELOPMENT: "New development" }[c]}</option>)}
              </SelectField>
              <SelectField label="Property type" error={errors.type?.message} {...register("type")}>{PROPERTY_TYPES.map((t) => <option key={t} value={t}>{label(t)}</option>)}</SelectField>
              <Field label={category === "RENT" ? "Rent in rand" : "Price in rand"} inputMode="decimal" error={errors.price?.message} {...register("price", number)} />
              {category === "RENT" && <SelectField label="Paid every" error={errors.rentalPeriod?.message} {...register("rentalPeriod")}>{RENTAL_PERIODS.map((p) => <option key={p} value={p}>{label(p)}</option>)}</SelectField>}
            </div>
            <Check {...register("negotiable")}>The price is negotiable</Check>
            <TextArea label="Description" maxLength={5000} hint={`At least ${MIN_DESCRIPTION} characters. Leave out phone numbers and email addresses.`} error={errors.description?.message} {...register("description")} />
          </section>
          <section className="panel space-y-4">
            <h2 className="text-xl">Location</h2>
            <SuburbSelect suburbs={choices.suburbs} error={errors.suburbId?.message} {...register("suburbId")} />
            <Field label="Street address (optional)" autoComplete="off" hint="Private unless you choose to show it." error={errors.privateAddress?.message} {...register("privateAddress")} />
            <Check {...register("showAddress")}>Show the street address publicly</Check>
          </section>
          <section className="panel space-y-4">
            <h2 className="text-xl">Details</h2>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <Field label="Bedrooms" inputMode="numeric" error={errors.bedrooms?.message} {...register("bedrooms", number)} />
              <Field label="Bathrooms" inputMode="decimal" error={errors.bathrooms?.message} {...register("bathrooms", number)} />
              <Field label="Parking" inputMode="numeric" error={errors.parking?.message} {...register("parking", number)} />
              <Field label="Floor area (m²)" inputMode="numeric" error={errors.floorArea?.message} {...register("floorArea", number)} />
              <Field label="Land area (m²)" inputMode="numeric" error={errors.landArea?.message} {...register("landArea", number)} />
            </div>
            <Field label="Video link (optional)" type="url" placeholder="https://" error={errors.videoUrl?.message} {...register("videoUrl")} />
            {groups.map((group) => (
              <fieldset key={group}><legend className="text-sm font-medium">{group}</legend>
                <div className="flex flex-wrap gap-x-6">{choices.features.filter((f) => f.group === group).map((f) => <Check key={f.id} value={f.id} {...register("featureIds")}>{f.name}</Check>)}</div>
              </fieldset>
            ))}
            {members.length > 0 && <SelectField label="Responsible person" hint="Receives the enquiries." error={errors.assignedAgentId?.message} {...register("assignedAgentId")}>{members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</SelectField>}
          </section>
          {result && <Notice tone={result.ok ? "info" : "error"}>{result.text}</Notice>}
          {canEdit && <SubmitButton variant={canSubmit ? "quiet" : "primary"} disabled={isSubmitting}>{isSubmitting ? "Saving" : "Save changes"}</SubmitButton>}
        </fieldset>
      </form>
      {canSubmit && (
        <section className="panel">
          <h2 className="text-xl">Send for review</h2>
          {missing.length > 0 ? <><p className="mt-1 text-mute">Still needed:</p><ul className="mt-2 list-disc space-y-1 pl-5">{missing.map((m) => <li key={m}>{m}</li>)}</ul></>
            : <p className="mt-1 leading-7 text-mute">A moderator checks the listing before it becomes public.</p>}
          {isDirty && <p className="mt-3 text-sm">Save your changes first.</p>}
          <Button arrow className="mt-4 w-full" disabled={missing.length > 0 || isDirty} onClick={submit}>Send for review</Button>
        </section>
      )}
    </div>
  );
}
