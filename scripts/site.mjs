// `npm run site`: builds the finished site and runs it on http://localhost:3000 with the database in .env.
// Much faster than `npm run dev`, but changes to the code only appear after running it again.
import { spawnSync } from "node:child_process";
import { cpSync, rmSync } from "node:fs";
import path from "node:path";

process.loadEnvFile(".env");
const node = (...args) => {
  const { status } = spawnSync(process.execPath, args, { stdio: "inherit" });
  if (status !== 0) process.exit(status ?? 1);
};
node("node_modules/prisma/build/index.js", "migrate", "deploy");
node("--import", "tsx", "prisma/reference.ts");
node("node_modules/prisma/build/index.js", "generate");
node("node_modules/next/dist/bin/next", "build");

// A copy of its own, so that tests can build again while the site is open.
const home = path.resolve(".local/site");
rmSync(home, { recursive: true, force: true });
cpSync(".next/standalone", home, { recursive: true });
cpSync(".next/static", path.join(home, ".next/static"), { recursive: true });
cpSync("public", path.join(home, "public"), { recursive: true });

// Full paths, because the server changes its working folder.
Object.assign(process.env, {
  NODE_ENV: "production", PORT: "3000", HOSTNAME: "localhost",
  UPLOAD_DIR: path.resolve(process.env.UPLOAD_DIR || ".local/uploads"), MAIL_DIR: path.resolve(process.env.MAIL_DIR || ".local/mail"),
});
// Without an email account, messages are saved as files, as in development.
if (!process.env.SMTP_HOST) process.env.MAIL_TO_DISK = "true";
await import("../.local/site/server.js");
