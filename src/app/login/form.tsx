"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "@/components/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { Field, Notice } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { authClient, authMessage } from "@/lib/auth-client";
import { loginSchema } from "@/lib/validation/account";

export function LoginForm({ next }: { next: string }) {
  const [problem, setProblem] = useState("");
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema), defaultValues: { email: "", password: "" },
  });

  const submit = handleSubmit(async (values) => {
    setProblem("");
    const { data, error } = await authClient.signIn.email({ ...values, callbackURL: next });
    if (error) {
      setProblem(error.code === "EMAIL_NOT_VERIFIED"
        ? "Confirm your email address first. We have sent you a new link."
        : authMessage(error));
      return;
    }
    // A full page load, so every part of the page sees the new session.
    window.location.assign("twoFactorRedirect" in data && data.twoFactorRedirect ? `/two-factor?next=${encodeURIComponent(next)}` : next);
  });

  return (
    <form method="post" onSubmit={submit} noValidate className="space-y-4">
      {problem && <Notice tone="error">{problem}</Notice>}
      <Field label="Email address" type="email" autoComplete="email" error={errors.email?.message} {...register("email")} />
      <Field label="Password" type="password" autoComplete="current-password" error={errors.password?.message} {...register("password")} />
      <p className="text-right text-sm"><Link className="font-medium underline" href="/forgot-password">Forgot your password?</Link></p>
      <SubmitButton arrow disabled={isSubmitting} className="w-full">{isSubmitting ? "Logging in" : "Log in"}</SubmitButton>
      <p className="text-center text-sm">New to Vhudzulo? <Link className="font-medium underline" href={next === "/dashboard" ? "/register" : `/register?next=${encodeURIComponent(next)}`}>Create an account</Link></p>
    </form>
  );
}
