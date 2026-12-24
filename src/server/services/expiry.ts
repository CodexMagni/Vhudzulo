/** Published -> Expired, made by the system when the listing period ends. The provider renews by sending it for review again. */
import type { Property } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { notify } from "@/server/jobs/notify";
import { responsiblePerson } from "./contact";

type Ended = Pick<Property, "id" | "title" | "agencyId" | "assignedAgentId" | "providerProfileId">;

/** Safe to run from several servers at once: each listing is changed, recorded and emailed about once. */
export async function expireListings() {
  const ended = await db.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<Ended[]>`
      UPDATE "Property" SET "status" = 'EXPIRED', "updatedAt" = now() WHERE "status" = 'PUBLISHED' AND "expiresAt" <= now()
      RETURNING "id", "title", "agencyId", "assignedAgentId", "providerProfileId"`;
    await tx.auditLog.createMany({ data: rows.map((r) => ({ action: "listing.expired", recordType: "Property", recordId: r.id, details: { from: "PUBLISHED", to: "EXPIRED" } })) });
    return rows;
  });
  for (const listing of ended) {
    const provider = await responsiblePerson(db, listing);
    if (provider) {
      await notify(provider, {
        subject: `${listing.title}: your listing has ended`, intro: `Your listing “${listing.title}” was public for 60 days and has now left the site. If the home is still available, check the details and send it for review again.`,
        label: "Renew listing", path: `/provide/listings/${listing.id}`,
      });
    }
  }
  return ended.length;
}
