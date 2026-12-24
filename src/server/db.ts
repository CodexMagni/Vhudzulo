import { PrismaPg } from "@prisma/adapter-pg";
import { attachDatabasePool } from "@vercel/functions";
import { Pool } from "pg";
import { PrismaClient } from "@/generated/prisma/client";

function connections() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL, keepAlive: true,
    // Opening a connection to an online database takes seconds, so a quiet one is kept for four minutes.
    // Neon puts its database to sleep after five, and keeping it longer would not help.
    // Vercel pauses the site between visits, so there they are closed soon, before they go stale.
    idleTimeoutMillis: process.env.VERCEL ? 5_000 : 240_000,
  });
  if (process.env.VERCEL) attachDatabasePool(pool);
  return pool;
}

function create() {
  return new PrismaClient({
    adapter: new PrismaPg(connections(), { disposeExternalPool: true }),
    // The defaults suit a database on the same computer. An online one is further away, and wakes up after a pause.
    transactionOptions: { maxWait: 10_000, timeout: 20_000 },
  });
}

const store = globalThis as unknown as { vhudzuloDb?: ReturnType<typeof create> };
export const db = store.vhudzuloDb ?? create();
if (process.env.NODE_ENV !== "production") store.vhudzuloDb = db;

export type Tx = Parameters<Parameters<typeof db.$transaction>[0]>[0];
