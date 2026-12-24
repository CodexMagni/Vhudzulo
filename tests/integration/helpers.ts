/** Invented people and agencies for the database tests. */
import { randomUUID } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import type { StaffRoleName } from "@/generated/prisma/enums";
import { loadActor } from "@/server/auth/actor";
import { db } from "@/server/db";
import type { Actor } from "@/server/policies";

export const run = randomUUID().slice(0, 8);
export type Person = { id: string; email: string; me: () => Promise<Actor> };

export async function person(name: string, ...staff: StaffRoleName[]): Promise<Person> {
  const { id, email } = await db.user.create({ data: { name, email: `${name.toLowerCase().replaceAll(" ", "-")}-m-${run}@vhudzulo.test`, emailVerified: true, twoFactorEnabled: staff.length > 0, staffRoles: { create: staff.map((role) => ({ role })) } } });
  return { id, email, me: async () => (await loadActor(id))! };
}
export async function mailTo(p: Person) {
  const files = (await readdir(".local/mail-test").catch(() => [])).filter((f) => f.endsWith(`-${p.email}.json`)).sort();
  return Promise.all(files.map(async (f) => JSON.parse(await readFile(`.local/mail-test/${f}`, "utf8")) as { subject: string; url: string; text: string }));
}
export async function agency(name: string, owner: Person, agent: Person) {
  const current = { certificateNumber: "T-1", certificateExpiry: new Date("2099-01-01") };
  return (await db.agency.create({ data: { name, slug: `${name.toLowerCase()}-${run}`, ...current, memberships: { create: [{ userId: owner.id, role: "OWNER" }, { userId: agent.id, role: "AGENT", ...current }] } } })).id;
}
