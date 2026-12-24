"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Check, Field, Notice } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { api } from "@/lib/api";
import { profileSchema, type ProfileInput } from "@/lib/validation/account";

export function ProfileForm({ initial, email }: { initial: ProfileInput; email: string }) {
  const router = useRouter();
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<ProfileInput>({ resolver: zodResolver(profileSchema), defaultValues: initial });

  const submit = handleSubmit(async (values) => {
    setResult(null);
    const response = await api("/api/me", "PATCH", values);
    if (response.ok) { setResult({ ok: true, text: "Your profile has been saved." }); router.refresh(); return; }
    for (const [name, message] of Object.entries(response.fields)) setError(name as keyof ProfileInput, { message });
    setResult({ ok: false, text: response.message });
  });

  return (
    <form method="post" onSubmit={submit} noValidate className="panel max-w-xl space-y-5">
      {result && <Notice tone={result.ok ? "info" : "error"}>{result.text}</Notice>}
      <Field label="Full name" autoComplete="name" error={errors.name?.message} {...register("name")} />
      <Field label="Email address" name="email" value={email} readOnly hint="Only you and Vhudzulo staff can see this." />
      <Field label="Phone number (optional)" type="tel" autoComplete="tel" hint="Never shown publicly." error={errors.phone?.message} {...register("phone")} />
      <fieldset><legend className="text-sm font-medium">I am here to</legend>
        <Check {...register("wantsToSearch")}>Look for a property</Check>
        <Check {...register("wantsToAdvertise")}>Advertise a property</Check>
      </fieldset>
      <fieldset><legend className="text-sm font-medium">Emails</legend>
        <Check {...register("marketingEmails")}>News and offers from Vhudzulo</Check>
      </fieldset>
      <SubmitButton disabled={isSubmitting}>{isSubmitting ? "Saving" : "Save profile"}</SubmitButton>
    </form>
  );
}
