import { notFound } from "next/navigation";
import { FindForm, searchText } from "@/components/find-form";
import { Pager, pageNumber } from "@/components/pager";
import { StaffRoleName } from "@/generated/prisma/enums";
import { label } from "@/lib/format";
import { requireActor } from "@/server/auth/session";
import { canChangeStaffRole, canChangeUserStatus, canManageUsers, canViewUsers } from "@/server/policies";
import { listUsers } from "@/server/services/staff";
import { StatusForm } from "../status-form";
import { RoleSwitches } from "./roles";

export const metadata = { title: "Users" };

export default async function UsersPage({ searchParams }: PageProps<"/staff/users">) {
  const actor = await requireActor("/staff/users");
  if (!canViewUsers(actor)) notFound();
  const params = await searchParams;
  const query = searchText(params.q);
  const page = pageNumber(params.page);
  const { users, total, pages } = await listUsers(actor, { query, page });
  const pageLink = (n: number) => `/staff/users?${new URLSearchParams({ ...(query && { q: query }), page: String(n) })}`;

  return (
    <>
      <h1 className="text-3xl">Users</h1>
      <FindForm query={query} label="Name or email" />
      <p className="mb-3 text-sm text-mute">{total} {total === 1 ? "person" : "people"}</p>
      <ul className="space-y-3">
        {users.map((u) => {
          const held = u.staffRoles.map((r) => r.role);
          return (
            <li key={u.id} className="panel !p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div><p className="font-medium">{u.name}</p><p className="text-sm text-mute">{u.email}</p></div>
                <p className="text-sm">{label(u.status)}, {u.emailVerified ? "email verified" : "email not verified"}</p>
              </div>
              {held.length > 0 && <p className="mt-2 text-sm">Staff: {held.map(label).join(", ")}{!u.twoFactorEnabled && " (waiting for two-factor login)"}</p>}
              {canManageUsers(actor) && u.id !== actor.userId && (
                <RoleSwitches userId={u.id} name={u.name} roles={Object.values(StaffRoleName).map((role) => ({ role, label: label(role), held: held.includes(role), allowed: canChangeStaffRole(actor, u.id, role) }))} />
              )}
              {u.status !== "DEACTIVATED" && canChangeUserStatus(actor, { userId: u.id, staffRoles: held }) && <StatusForm key={u.status} kind="users" id={u.id} name={u.name} suspended={u.status === "SUSPENDED"} />}
            </li>
          );
        })}
      </ul>
      <Pager page={page} pages={pages} href={pageLink} />
    </>
  );
}
