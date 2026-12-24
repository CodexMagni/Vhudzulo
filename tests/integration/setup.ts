import { rmSync } from "node:fs";
import { ensureLocalDb, rebuildTestDatabase } from "../../scripts/local-db-lib.mjs";

/** Builds a fresh test database. Never touches the development database. */
export default async function setup() {
  const stop = process.env.TEST_DATABASE_URL ? async () => {} : await ensureLocalDb();
  await rebuildTestDatabase(process.env.TEST_DATABASE_URL ?? "postgresql://vhudzulo:vhudzulo@localhost:54329/vhudzulo_test");
  for (const dir of [".local/mail-test", ".local/uploads-test"]) rmSync(dir, { recursive: true, force: true });
  return stop;
}
