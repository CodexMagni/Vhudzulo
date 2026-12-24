import type { Prisma } from "@/generated/prisma/client";
import { db, type Tx } from "@/server/db";
import type { Actor } from "@/server/policies";

/** Always takes the transaction, so a change and its history are saved together or not at all. */
export function writeAudit(
  tx: Tx,
  entry: { actorId: string; action: string; recordType: string; recordId: string; details?: Prisma.InputJsonObject },
) {
  return tx.auditLog.create({ data: { ...entry, details: entry.details ?? {} } });
}

const QUIET = 15 * 60_000;

/** Records that staff looked at private data. The same look within 15 minutes is written once, so paging does not bury other records. */
export async function recordAccess(actor: Actor, action: `access.${string}`, details: Record<string, string>) {
  const last = await db.auditLog.findFirst({ where: { actorId: actor.userId, action, createdAt: { gt: new Date(Date.now() - QUIET) } }, orderBy: { createdAt: "desc" }, select: { details: true } });
  if (last && JSON.stringify(last.details) === JSON.stringify(details)) return;
  await writeAudit(db, { actorId: actor.userId, action, recordType: "Staff area", recordId: actor.userId, details });
}
