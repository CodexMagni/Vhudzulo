// `npm run dev`: settings, database, migrations, demo data, then the site.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { ensureLocalDb, LOCAL_PORT } from "./local-db-lib.mjs";

if (!existsSync(".env")) {
  const secret = randomBytes(32).toString("base64url");
  writeFileSync(".env", readFileSync(".env.example", "utf8")
    .replace('BETTER_AUTH_SECRET=""', `BETTER_AUTH_SECRET="${secret}"`));
  console.log("Created .env with a new random secret.");
}
process.loadEnvFile(".env");

let stop = async () => {};
if (process.env.DATABASE_URL?.includes(`:${LOCAL_PORT}/`)) stop = await ensureLocalDb();

function run(script) {
  const result = spawnSync(process.execPath, script, { stdio: "inherit" });
  if (result.status !== 0) { stop().finally(() => process.exit(result.status ?? 1)); return false; }
  return true;
}

if (run(["node_modules/prisma/build/index.js", "migrate", "deploy"]) &&
    run(["--import", "tsx", "prisma/seed.ts"])) {
  const site = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "-H", "localhost", ...process.argv.slice(2)], { stdio: "inherit" });
  for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => site.kill());
  site.on("exit", async (code) => { await stop(); process.exit(code ?? 0); });
}
