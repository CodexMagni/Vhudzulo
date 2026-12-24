import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { Notice } from "@/components/ui/field";
import { safeNext } from "@/lib/format";
import { getActor } from "@/server/auth/session";
import { LoginForm } from "./form";

export const metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next, reset } = await searchParams;
  const target = safeNext(typeof next === "string" ? next : null);
  if (await getActor()) redirect(target);
  return (
    <AuthShell title="Welcome back">
      {reset === "done" && <div className="mb-4"><Notice>Your password has been changed. Log in with the new one.</Notice></div>}
      <LoginForm next={target} />
    </AuthShell>
  );
}
