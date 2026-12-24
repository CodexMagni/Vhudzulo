import { today } from "@/lib/validation/provider";
import type { db, Tx } from "@/server/db";

export function certificateState(number: string | null, expiry: Date | null): "missing" | "expired" | "current" {
  if (!number || !expiry) return "missing";
  return expiry.toISOString().slice(0, 10) < today() ? "expired" : "current";
}

/**
 * Agencies and agents need current Fidelity Fund Certificate details before a listing can be submitted.
 * Vhudzulo records what was entered. It does not check the certificate itself.
 */
export async function getCertificateProblems(tx: Tx | typeof db, agencyId: string, responsibleUserId: string | null) {
  const agency = await tx.agency.findUniqueOrThrow({ where: { id: agencyId }, select: { certificateNumber: true, certificateExpiry: true } });
  const member = responsibleUserId && await tx.agencyMembership.findFirst({
    where: { agencyId, userId: responsibleUserId, status: "ACTIVE" }, select: { role: true, certificateNumber: true, certificateExpiry: true },
  });
  const say = (who: string, state: ReturnType<typeof certificateState>) =>
    state === "current" ? null : `The ${who}'s Fidelity Fund Certificate ${state === "missing" ? "details are missing" : "has expired"}.`;
  return {
    agency: say("agency", certificateState(agency.certificateNumber, agency.certificateExpiry)),
    agent: member && member.role === "AGENT" ? say("agent", certificateState(member.certificateNumber, member.certificateExpiry)) : null,
  };
}
