/**
 * `npm run make-admin -- person@example.com`: makes the first super administrator of a new site.
 * After that, administrators give out staff roles on /staff/users, so this refuses to run a second time.
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const email = process.argv[2]?.trim().toLowerCase();
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
async function run() {
  if (!email) return "Give the email address of an account: npm run make-admin -- person@example.com";
  if (await db.staffRole.count({ where: { role: "SUPER_ADMIN" } })) return "This site already has a super administrator. They can give out roles on /staff/users.";
  const user = await db.user.findUnique({ where: { email } });
  if (!user) return "Nobody has registered with that email address yet. Register on the site first.";
  if (!user.emailVerified || user.status !== "ACTIVE") return "Confirm that account's email address first, with the link in the email.";
  await db.$transaction([
    db.staffRole.createMany({ data: (["SUPER_ADMIN", "LISTING_MODERATOR", "COMMUNITY_MODERATOR"] as const).map((role) => ({ userId: user.id, role })), skipDuplicates: true }),
    db.auditLog.create({ data: { action: "staff_role.first_admin", recordType: "User", recordId: user.id, details: { by: "make-admin command" } } }),
  ]);
  return "Done. Log in, and turn on two-factor login to open the staff area.";
}
console.log(await run());
await db.$disconnect();
