// Runs a real PostgreSQL 18 from node_modules, so development needs no Docker or installer.
import { spawnSync } from "node:child_process";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { existsSync } from "node:fs";
import EmbeddedPostgres from "embedded-postgres";
import pg from "pg";

export const LOCAL_PORT = 54329;
/** In the user's home folder, because file syncing (OneDrive) can damage a running database. */
const databaseDir = path.join(os.homedir(), ".vhudzulo", "postgres");

export function portOpen(port) {
  return new Promise((resolve) => {
    const socket = net.connect({ port, host: "127.0.0.1" });
    socket.setTimeout(1000);
    const done = (open) => { socket.destroy(); resolve(open); };
    socket.once("connect", () => done(true));
    socket.once("error", () => done(false));
    socket.once("timeout", () => done(false));
  });
}

async function answers() {
  const client = new pg.Client({ connectionString: `postgresql://vhudzulo:vhudzulo@127.0.0.1:${LOCAL_PORT}/postgres`, connectionTimeoutMillis: 5000 });
  client.on("error", () => {});
  try { await client.connect(); await client.end(); return true; } catch { return false; }
}

/**
 * On Windows, closing the terminal can end the database but leave one of its helper processes holding the port.
 * Ends only PostgreSQL processes that run from this project and whose main process is gone.
 */
function clearLeftovers() {
  if (process.platform !== "win32") return;
  const folder = path.resolve("node_modules", "@embedded-postgres").replaceAll("\\", "/");
  spawnSync("powershell", ["-NoProfile", "-Command", `
    $all = Get-CimInstance Win32_Process -Filter "Name='postgres.exe'" | Where-Object { $_.CommandLine -and $_.CommandLine.Replace('\\', '/').TrimStart('"').StartsWith($env:VHU_PG, 'OrdinalIgnoreCase') }
    $all | Where-Object { $_.CommandLine -match '--forkchild' -and $all.ProcessId -notcontains $_.ParentProcessId } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }`],
    { env: { ...process.env, VHU_PG: folder }, timeout: 60_000 });
}

/** Starts the local database if it is not already running. Returns a stop function. */
export async function ensureLocalDb() {
  if (await portOpen(LOCAL_PORT)) {
    // Three tries, because a database that is starting or busy may be slow to answer.
    for (let i = 0; i < 3; i++) if (await answers()) return async () => {};
    console.log("The local database is not answering. Clearing what an earlier run left behind.");
    clearLeftovers();
    if (await portOpen(LOCAL_PORT)) throw new Error(`Port ${LOCAL_PORT} is in use, but the local database does not answer. Restart the computer and try again.`);
  }
  const server = new EmbeddedPostgres({
    databaseDir,
    user: "vhudzulo",
    password: "vhudzulo",
    port: LOCAL_PORT,
    persistent: true,
    initdbFlags: ["--encoding=UTF8", "--locale-provider=builtin", "--builtin-locale=C.UTF-8", "--locale=C"],
    postgresFlags: ["-c", "listen_addresses=127.0.0.1"],
    onLog: () => {},
    onError: (e) => { if (e) console.error(String(e)); },
  });
  const isNew = !existsSync(path.join(databaseDir, "PG_VERSION"));
  if (isNew) await server.initialise();
  await server.start();
  if (isNew) await server.createDatabase("vhudzulo");
  return () => server.stop();
}

/** Drops and rebuilds a test database from the real migrations and demo data. */
export async function rebuildTestDatabase(url) {
  const name = new URL(url).pathname.slice(1);
  if (!/_(test|e2e)$/.test(name)) throw new Error(`Refusing to rebuild "${name}": the name must end in _test or _e2e.`);
  const adminUrl = new URL(url);
  adminUrl.pathname = "/postgres";
  const admin = new pg.Client({ connectionString: adminUrl.href });
  await admin.connect();
  await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
  await admin.query(`CREATE DATABASE "${name}"`);
  await admin.end();
  const env = { ...process.env, NODE_ENV: "test", DATABASE_URL: url };
  for (const args of [["node_modules/prisma/build/index.js", "migrate", "deploy"], ["--import", "tsx", "prisma/seed.ts"]]) {
    const result = spawnSync(process.execPath, args, { env, encoding: "utf8" });
    if (result.status !== 0) throw new Error(result.stdout + result.stderr);
  }
}
