import type { Prisma } from "@/generated/prisma/client";
import type { Tx } from "@/server/db";

/** Always takes the transaction, so a change and its history are saved together or not at all. */
export function writeAudit(
  tx: Tx,
  entry: { actorId: string; action: string; recordType: string; recordId: string; details?: Prisma.InputJsonObject },
) {
  return tx.auditLog.create({ data: { ...entry, details: entry.details ?? {} } });
}
