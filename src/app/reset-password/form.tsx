"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { Field, Notice } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { authClient, authMessage } from "@/lib/auth-client";
import { resetSchema } from "@/lib/validation/account";

export function ResetForm({ token }: { token: string }) {
  const [problem, setProblem] = useState("");
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<z.infer<typeof resetSchema>>({
    resolver: zodResolver(resetSchema), defaultValues: { password: "", confirm: "" },
  });
  const submit = handleSubmit(async ({ password }) => {
    setProblem("");
    const { error } = await authClient.resetPassword({ newPassword: password, token });
    if (error) setProblem(error.code === "INVALID_TOKEN" ? "This link has expired or was already used. Ask for a new one." : authMessage(error));
    else window.location.assign("/login?reset=done");
  });
  return (
    <form method="post" onSubmit={submit} noValidate className="space-y-4">
      {problem && <Notice tone="error">{problem}</Notice>}
      <Field label="New password" type="password" autoComplete="new-password" hint="At least 10 characters." error={errors.password?.message} {...register("password")} />
      <Field label="Repeat new password" type="password" autoComplete="new-password" error={errors.confirm?.message} {...register("confirm")} />
      <SubmitButton arrow disabled={isSubmitting} className="w-full">Change password</SubmitButton>
    </form>
  );
}
