"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "@/components/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { Check, Field, Notice } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { authClient, authMessage } from "@/lib/auth-client";
import { LEGAL_VERSIONS } from "@/lib/legal";
import { registerSchema } from "@/lib/validation/account";

type Values = z.infer<typeof registerSchema>;

export function RegisterForm({ next }: { next: string }) {
  const [problem, setProblem] = useState("");
  const [sentTo, setSentTo] = useState("");
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Values>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", email: "", password: "", acceptTerms: false, marketingEmails: false },
  });

  const submit = handleSubmit(async ({ name, email, password, acceptTerms, marketingEmails }) => {
    setProblem("");
    const { error } = await authClient.signUp.email({
      name, email, password, marketingEmails, callbackURL: next,
      acceptTerms, termsVersion: LEGAL_VERSIONS.TERMS, privacyVersion: LEGAL_VERSIONS.PRIVACY,
    } as Parameters<typeof authClient.signUp.email>[0]);
    if (error) setProblem(authMessage(error));
    else setSentTo(email);
  });

  if (sentTo) {
    // The same words whether or not the email was already registered, so accounts cannot be discovered.
    return (
      <div className="space-y-4">
        <Notice><strong>Check your email.</strong> We sent a link to {sentTo}. Open it within 1 hour to finish creating your account.</Notice>
        <p className="text-sm leading-6 text-mute">Nothing there? Look in your spam folder. If you already have an account, <Link className="underline" href={`/login?next=${encodeURIComponent(next)}`}>log in</Link> or <Link className="underline" href="/forgot-password">reset your password</Link>.</p>
      </div>
    );
  }
  return (
    <form method="post" onSubmit={submit} noValidate className="space-y-4">
      {problem && <Notice tone="error">{problem}</Notice>}
      <Field label="Full name" autoComplete="name" error={errors.name?.message} {...register("name")} />
      <Field label="Email address" type="email" autoComplete="email" error={errors.email?.message} {...register("email")} />
      <Field label="Password" type="password" autoComplete="new-password" hint="At least 10 characters. A few unrelated words work well." error={errors.password?.message} {...register("password")} />
      <div>
        <Check error={errors.acceptTerms?.message} {...register("acceptTerms")}>
          I accept the <Link className="font-medium underline" href="/legal/terms" target="_blank">terms</Link> and <Link className="font-medium underline" href="/legal/privacy" target="_blank">privacy notice</Link>.
        </Check>
        <Check {...register("marketingEmails")}>Send me news and offers from Vhudzulo (optional).</Check>
      </div>
      <SubmitButton arrow disabled={isSubmitting} className="w-full">{isSubmitting ? "Creating account" : "Create account"}</SubmitButton>
      <p className="text-center text-sm">Already have an account? <Link className="font-medium underline" href={`/login?next=${encodeURIComponent(next)}`}>Log in</Link></p>
    </form>
  );
}
