import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

function create() {
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
}

const store = globalThis as unknown as { vhudzuloDb?: ReturnType<typeof create> };
export const db = store.vhudzuloDb ?? create();
if (process.env.NODE_ENV !== "production") store.vhudzuloDb = db;

export type Tx = Parameters<Parameters<typeof db.$transaction>[0]>[0];
