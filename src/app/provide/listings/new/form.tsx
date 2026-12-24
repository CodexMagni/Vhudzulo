"use client";
import { useState } from "react";
import { SuburbSelect } from "@/components/suburb-select";
import { Field, Notice, SelectField } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { formText, useSubmit } from "@/components/use-submit";
import { label } from "@/lib/format";
import { PROPERTY_TYPES, RENTAL_PERIODS } from "@/lib/validation/listing";
import type { ListingChoices } from "@/server/services/listings";

export type OwnerOption = { key: string; name: string; owner: { agencyId: string } | { providerProfileId: string }; categories: { value: string; label: string }[] };

export function NewListingForm({ owners, initial, suburbs }: { owners: OwnerOption[]; initial: string; suburbs: ListingChoices["suburbs"] }) {
  const { busy, problem, fields, send } = useSubmit();
  const [ownerKey, setOwnerKey] = useState(initial);
  const owner = owners.find((o) => o.key === ownerKey) ?? owners[0]!;
  const [picked, setPicked] = useState("");
  const category = owner.categories.some((c) => c.value === picked) ? picked : owner.categories[0]!.value;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const price = formText(form, "price").replace(/\s/g, "");
    const listing = await send<{ id: string }>("/api/properties", "POST", {
      owner: owner.owner, title: formText(form, "title"), category, type: formText(form, "type"), suburbId: formText(form, "suburbId"),
      price: price === "" ? null : Number(price), rentalPeriod: category === "RENT" ? formText(form, "rentalPeriod") : null,
    });
    if (listing) window.location.assign(`/provide/listings/${listing.id}`);
  }
  return (
    <form method="post" onSubmit={submit} noValidate className="panel space-y-4">
      {problem && <Notice tone="error">{problem}</Notice>}
      {owners.length > 1 && <SelectField label="Advertise as" name="owner" value={owner.key} onChange={(e) => setOwnerKey(e.target.value)}>{owners.map((o) => <option key={o.key} value={o.key}>{o.name}</option>)}</SelectField>}
      <SelectField label="What are you advertising?" name="category" value={category} onChange={(e) => setPicked(e.target.value)} error={fields.category}>{owner.categories.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</SelectField>
      <SelectField label="Property type" name="type" error={fields.type}>{PROPERTY_TYPES.map((t) => <option key={t} value={t}>{label(t)}</option>)}</SelectField>
      <Field label="Title" name="title" maxLength={100} hint="For example: Family home near the park" error={fields.title} />
      <SuburbSelect suburbs={suburbs} name="suburbId" error={fields.suburbId} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={category === "RENT" ? "Rent in rand" : "Price in rand"} name="price" inputMode="decimal" error={fields.price} />
        {category === "RENT" && <SelectField label="Paid every" name="rentalPeriod" error={fields.rentalPeriod}>{RENTAL_PERIODS.map((p) => <option key={p} value={p}>{label(p)}</option>)}</SelectField>}
      </div>
      <SubmitButton arrow disabled={busy} className="w-full">Save draft and continue</SubmitButton>
    </form>
  );
}
