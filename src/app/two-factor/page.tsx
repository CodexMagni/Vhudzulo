"use client";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { AuthShell } from "@/components/auth-shell";
import { Field, Notice } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { authClient, authMessage } from "@/lib/auth-client";
import { safeNext } from "@/lib/format";

function Form() {
  const next = safeNext(useSearchParams().get("next"));
  const [backup, setBackup] = useState(false);
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get("code")).trim();
    setBusy(true);
    setProblem("");
    const { error } = backup
      ? await authClient.twoFactor.verifyBackupCode({ code })
      : await authClient.twoFactor.verifyTotp({ code: code.replace(/\s/g, "") });
    if (!error) return window.location.assign(next);
    setProblem(error.status === 401 ? "That code is not right, or it has expired. Try the newest one." : authMessage(error));
    setBusy(false);
  }
  return (
    <form method="post" onSubmit={submit} className="space-y-4">
      {problem && <Notice tone="error">{problem}</Notice>}
      <Field key={String(backup)} label={backup ? "Backup code" : "6-digit code"} name="code" required autoFocus
        inputMode={backup ? "text" : "numeric"} autoComplete="one-time-code" />
      <SubmitButton arrow disabled={busy} className="w-full">Continue</SubmitButton>
      <button type="button" onClick={() => { setBackup(!backup); setProblem(""); }} className="min-h-11 w-full text-sm font-medium underline">
        {backup ? "Use my authenticator app" : "Use a backup code"}
      </button>
    </form>
  );
}

export default function TwoFactorPage() {
  return <AuthShell title="Enter your login code" intro="Open your authenticator app to find it."><Suspense><Form /></Suspense></AuthShell>;
}
