import { notFound, redirect } from "next/navigation";
import { Header } from "@/components/header";
import { Tabs } from "@/components/nav";
import { requireActor } from "@/server/auth/session";
import { canEnterStaffArea, canReadReviewQueue, canViewUsers } from "@/server/policies";

export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  const actor = await requireActor("/dashboard");
  if (actor.staffNeedsTwoFactor) redirect("/dashboard/security");
  if (!canEnterStaffArea(actor)) notFound();
  const tabs = [
    ...(canReadReviewQueue(actor) ? [{ href: "/staff/listings", label: "Listing review" }] : []),
    ...(canViewUsers(actor) ? [{ href: "/staff/users", label: "Users" }] : []),
  ];
  return <><Header actor={actor} /><main id="main" className="shell py-4"><Tabs items={tabs} label="Staff area" /><div className="mt-7">{children}</div></main></>;
}
