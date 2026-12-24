import { notFound, redirect } from "next/navigation";
import { Header } from "@/components/header";
import { Tabs } from "@/components/nav";
import { requireActor } from "@/server/auth/session";
import { canEnterStaffArea, canReadAudit, canReadReviewQueue, canViewAgencies, canViewUsers, reportQueues } from "@/server/policies";

export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  const actor = await requireActor("/dashboard");
  if (actor.staffNeedsTwoFactor) redirect("/dashboard/security");
  if (!canEnterStaffArea(actor)) notFound();
  const tabs = [
    ...(canReadReviewQueue(actor) ? [{ href: "/staff/listings", label: "Listing review" }] : []),
    ...(canViewUsers(actor) ? [{ href: "/staff/users", label: "Users" }] : []),
    ...(canViewAgencies(actor) ? [{ href: "/staff/agencies", label: "Agencies" }] : []),
    ...(reportQueues(actor).length ? [{ href: "/staff/reports", label: "Reports" }] : []),
    ...(canReadAudit(actor) ? [{ href: "/staff/audit", label: "Audit records" }] : []),
  ];
  return <><Header actor={actor} /><main id="main" className="shell py-4"><Tabs items={tabs} label="Staff area" /><div className="mt-7">{children}</div></main></>;
}
