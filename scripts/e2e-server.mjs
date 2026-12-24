// Runs the production build for the browser tests, the same way the Docker image does,
// with its own database, emails and photos.
import { cpSync, existsSync, rmSync } from "node:fs";
import path from "node:path";
import { ensureLocalDb, rebuildTestDatabase } from "./local-db-lib.mjs";

if (!existsSync(".next/standalone/server.js")) throw new Error("Run `npm run build` first.");
const url = process.env.E2E_DATABASE_URL ?? "postgresql://vhudzulo:vhudzulo@localhost:54329/vhudzulo_e2e";
if (!process.env.E2E_DATABASE_URL) await ensureLocalDb();
await rebuildTestDatabase(url);
cpSync(".next/static", ".next/standalone/.next/static", { recursive: true });
cpSync("public", ".next/standalone/public", { recursive: true });

// Full paths, because the server changes its working folder.
const [mail, uploads] = [".local/mail-e2e", ".local/uploads-e2e"].map((dir) => path.resolve(dir));
for (const dir of [mail, uploads]) rmSync(dir, { recursive: true, force: true });
Object.assign(process.env, {
  NODE_ENV: "production", DATABASE_URL: url, MAIL_DIR: mail, MAIL_TO_DISK: "true", UPLOAD_DIR: uploads, SMTP_HOST: "",
  BETTER_AUTH_SECRET: "only-for-automated-tests-0123456789abcdef",
});
await import("../.next/standalone/server.js");
