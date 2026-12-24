import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { safeNext } from "@/lib/format";
import { getActor } from "@/server/auth/session";
import { RegisterForm } from "./form";

export const metadata = { title: "Create an account" };

export default async function RegisterPage({ searchParams }: PageProps<"/register">) {
  const { next } = await searchParams;
  const target = safeNext(typeof next === "string" ? next : null, "/dashboard?welcome=1");
  if (await getActor()) redirect(target);
  return <AuthShell title="Create your account" intro="One account to find a home, advertise one, or both."><RegisterForm next={target} /></AuthShell>;
}
