import { db } from "@/server/db";
import type { Actor, MaybeActor } from "@/server/policies";

/** Builds the actor from the database. Called on every request, so role changes apply at once. */
export async function loadActor(userId: string): Promise<MaybeActor> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      id: true, name: true, email: true, image: true, status: true, emailVerified: true, twoFactorEnabled: true,
      staffRoles: { select: { role: true } },
      providerProfiles: { select: { id: true, type: true } },
      memberships: {
        where: { status: "ACTIVE", agency: { status: "ACTIVE" } },
        select: { agencyId: true, role: true, agency: { select: { name: true } } },
        orderBy: { startedAt: "asc" },
      },
    },
  });
  if (!user || user.status !== "ACTIVE" || !user.emailVerified) return null;

  const held = user.staffRoles.map((r) => r.role);
  return {
    userId: user.id,
    name: user.name,
    email: user.email,
    image: user.image,
    staffRoles: user.twoFactorEnabled ? held : [],
    staffNeedsTwoFactor: held.length > 0 && !user.twoFactorEnabled,
    providers: user.providerProfiles,
    memberships: user.memberships.map((m) => ({ agencyId: m.agencyId, agencyName: m.agency.name, role: m.role })),
  } satisfies Actor;
}
