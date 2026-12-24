// `npm run dev`: settings, tables, places, then the site, using the database in .env.
// `npm run dev:demo`: the same with the database on this computer, which holds invented people and homes.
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
const demo = process.argv.includes("--demo");
if (demo) process.env.DATABASE_URL = `postgresql://vhudzulo:vhudzulo@localhost:${LOCAL_PORT}/vhudzulo`; // Wins over .env.
process.loadEnvFile(".env");
const local = process.env.DATABASE_URL?.includes(`localhost:${LOCAL_PORT}/`) ?? false;
console.log(local ? "Using the database on this computer, with demo data." : "Using the online database. Everything you do is real.");

let stop = async () => {};
if (local) stop = await ensureLocalDb();

function run(script) {
  const result = spawnSync(process.execPath, script, { stdio: "inherit" });
  if (result.status !== 0) { stop().finally(() => process.exit(result.status ?? 1)); return false; }
  return true;
}

if (run(["node_modules/prisma/build/index.js", "migrate", "deploy"]) &&
    run(["--import", "tsx", local ? "prisma/seed.ts" : "prisma/reference.ts"])) {
  const site = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "-H", "localhost", ...process.argv.slice(2).filter((a) => a !== "--demo")], { stdio: "inherit" });
  for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => site.kill());
  site.on("exit", async (code) => { await stop(); process.exit(code ?? 0); });
}
