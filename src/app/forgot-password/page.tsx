"use client";
import Link from "@/components/link";
import { useState } from "react";
import { AuthShell } from "@/components/auth-shell";
import { Field, Notice } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { authClient, authMessage } from "@/lib/auth-client";
import { emailSchema } from "@/lib/validation/account";

export default function ForgotPasswordPage() {
  const [state, setState] = useState<{ error?: string; problem?: string; sent?: boolean; busy?: boolean }>({});

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = emailSchema.safeParse(new FormData(event.currentTarget).get("email"));
    if (!email.success) return setState({ error: "Enter a valid email address." });
    setState({ busy: true });
    const { error } = await authClient.requestPasswordReset({ email: email.data, redirectTo: "/reset-password" });
    setState(error ? { problem: authMessage(error) } : { sent: true });
  }

  return (
    <AuthShell title="Reset your password" intro="Enter your email address and we will send you a link.">
      {state.sent ? <Notice><strong>Check your email.</strong> If that address has an account, a reset link is on its way. It works for 1 hour.</Notice> : (
        <form method="post" onSubmit={submit} noValidate className="space-y-4">
          {state.problem && <Notice tone="error">{state.problem}</Notice>}
          <Field label="Email address" name="email" type="email" autoComplete="email" error={state.error} />
          <SubmitButton arrow disabled={state.busy} className="w-full">Send reset link</SubmitButton>
        </form>
      )}
      <p className="mt-5 text-center text-sm"><Link className="font-medium underline" href="/login">Back to log in</Link></p>
    </AuthShell>
  );
}
