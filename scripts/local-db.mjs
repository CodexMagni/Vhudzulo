import { ensureLocalDb, LOCAL_PORT } from "./local-db-lib.mjs";

const stop = await ensureLocalDb();
console.log(`PostgreSQL is running on localhost:${LOCAL_PORT}. Press Ctrl+C to stop.`);
const keepAlive = setInterval(() => {}, 60_000);
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, async () => { clearInterval(keepAlive); await stop(); process.exit(0); });
}
