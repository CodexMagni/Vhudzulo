import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { safeNext } from "@/lib/format";
import { getActor } from "@/server/auth/session";
import { RegisterForm } from "./form";

export const metadata = { title: "Create an account" };

export default async function RegisterPage({ searchParams }: PageProps<"/register">) {
  const { next } = await searchParams;
  const target = safeNext(typeof next === "string" ? next : null, "/dashboard");
  // Somebody who came from a property, an invitation or the advertise page has already shown what they want.
  const asksRole = target.startsWith("/dashboard");
  if (await getActor()) redirect(target);
  return <AuthShell title="Create your account" intro="One account to find a home, advertise one, or both."><RegisterForm next={target} asksRole={asksRole} /></AuthShell>;
}
