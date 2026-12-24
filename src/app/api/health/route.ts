import { db } from "@/server/db";

export const dynamic = "force-dynamic";

/** For the uptime check: fails when the database cannot be reached. */
export async function GET() {
  try {
    await db.$queryRaw`SELECT 1`;
    return Response.json({ status: "ok" });
  } catch {
    return Response.json({ status: "unavailable" }, { status: 503 });
  }
}
