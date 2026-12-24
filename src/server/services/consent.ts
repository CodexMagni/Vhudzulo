import { LEGAL_VERSIONS } from "@/lib/legal";
import { db } from "@/server/db";

export async function recordConsent(userId: string) {
  await db.consent.createMany({
    data: [
      { userId, document: "TERMS", version: LEGAL_VERSIONS.TERMS },
      { userId, document: "PRIVACY", version: LEGAL_VERSIONS.PRIVACY },
    ],
    skipDuplicates: true,
  });
}

export async function hasCurrentConsent(userId: string) {
  const count = await db.consent.count({
    where: {
      userId,
      OR: [
        { document: "TERMS", version: LEGAL_VERSIONS.TERMS },
        { document: "PRIVACY", version: LEGAL_VERSIONS.PRIVACY },
      ],
    },
  });
  return count === 2;
}
