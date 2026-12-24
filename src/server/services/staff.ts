import type { StaffRoleName } from "@/generated/prisma/enums";
import { db } from "@/server/db";
import { AppError, forbidden, notFound } from "@/server/errors";
import { canChangeStaffRole, canManageUsers, canViewUsers, type MaybeActor } from "@/server/policies";
import { recordAccess, writeAudit } from "./audit";

const PAGE_SIZE = 24;

export async function listUsers(actor: MaybeActor, { query = "", page = 1 } = {}) {
  if (!actor || !canViewUsers(actor)) throw notFound();
  await recordAccess(actor, "access.users", query ? { searched: query } : {});
  const where = query
    ? { OR: [{ name: { contains: query, mode: "insensitive" as const } }, { email: { contains: query, mode: "insensitive" as const } }] }
    : {};
  const [total, users] = await Promise.all([
    db.user.count({ where }),
    db.user.findMany({
      where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE,
      select: {
        id: true, name: true, email: true, status: true, emailVerified: true, twoFactorEnabled: true,
        staffRoles: { select: { role: true } },
      },
    }),
  ]);
  return { users, total, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export async function setStaffRole(actor: MaybeActor, userId: string, role: StaffRoleName, granted: boolean) {
  if (!actor || !canManageUsers(actor)) throw notFound();
  if (!canChangeStaffRole(actor, userId, role)) {
    throw forbidden(actor.userId === userId
      ? "You cannot change your own staff roles."
      : "Only a super administrator can change administrator access.");
  }
  return db.$transaction(async (tx) => {
    const target = await tx.user.findUnique({ where: { id: userId }, select: { status: true, emailVerified: true } });
    if (!target) throw notFound();
    if (granted && (target.status !== "ACTIVE" || !target.emailVerified)) {
      throw new AppError("CONFLICT", "Staff roles need an active account with a verified email.");
    }
    const { count } = granted
      ? await tx.staffRole.createMany({ data: [{ userId, role, grantedById: actor.userId }], skipDuplicates: true })
      : await tx.staffRole.deleteMany({ where: { userId, role } });
    if (count > 0) {
      await writeAudit(tx, {
        actorId: actor.userId, action: granted ? "staff_role.granted" : "staff_role.revoked",
        recordType: "User", recordId: userId, details: { role },
      });
    }
    return { changed: count > 0 };
  });
}
