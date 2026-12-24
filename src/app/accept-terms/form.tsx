"use client";
import Link from "@/components/link";
import { useState } from "react";
import { Check, Notice } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { api } from "@/lib/api";
import { LEGAL_VERSIONS } from "@/lib/legal";

export function AcceptForm() {
  const [accept, setAccept] = useState(false);
  const [problem, setProblem] = useState("");
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const result = await api("/api/consent", "POST", { accept, terms: LEGAL_VERSIONS.TERMS, privacy: LEGAL_VERSIONS.PRIVACY });
    if (result.ok) window.location.assign("/dashboard");
    else setProblem(result.fields.accept ?? result.message);
  }
  return (
    <form method="post" onSubmit={submit} className="space-y-4">
      {problem && <Notice tone="error">{problem}</Notice>}
      <Check name="accept" checked={accept} onChange={(e) => setAccept(e.target.checked)}>
        I accept the <Link className="font-medium underline" href="/legal/terms" target="_blank">terms</Link> and <Link className="font-medium underline" href="/legal/privacy" target="_blank">privacy notice</Link>.
      </Check>
      <SubmitButton arrow className="w-full">Continue</SubmitButton>
    </form>
  );
}
