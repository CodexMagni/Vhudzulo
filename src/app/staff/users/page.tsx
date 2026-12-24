import Link from "@/components/link";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { StaffRoleName } from "@/generated/prisma/enums";
import { label } from "@/lib/format";
import { requireActor } from "@/server/auth/session";
import { canChangeStaffRole, canManageUsers, canViewUsers } from "@/server/policies";
import { listUsers } from "@/server/services/staff";
import { RoleSwitches } from "./roles";

export const metadata = { title: "Users" };

export default async function UsersPage({ searchParams }: PageProps<"/staff/users">) {
  const actor = await requireActor("/staff/users");
  if (!canViewUsers(actor)) notFound();
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim().slice(0, 80) : "";
  const page = Math.min(10_000, Math.max(1, Math.trunc(Number(params.page)) || 1));
  const { users, total, pages } = await listUsers(actor, { query, page });
  const pageLink = (n: number) => `/staff/users?${new URLSearchParams({ ...(query && { q: query }), page: String(n) })}`;

  return (
    <>
      <h1 className="text-3xl">Users</h1>
      <form className="my-5 flex max-w-xl gap-2">
        <label className="flex-1"><span className="sr-only">Name or email</span><input name="q" defaultValue={query} placeholder="Name or email" className="min-h-12 w-full rounded-2xl border border-line bg-white px-4 placeholder:text-mute" /></label>
        <Button type="submit">Find</Button>
      </form>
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
            </li>
          );
        })}
      </ul>
      {pages > 1 && <nav aria-label="Pages" className="mt-5 flex items-center gap-4 text-sm">{page > 1 && <Link className="underline" href={pageLink(page - 1)}>Previous</Link>}<span>Page {page} of {pages}</span>{page < pages && <Link className="underline" href={pageLink(page + 1)}>Next</Link>}</nav>}
    </>
  );
}
