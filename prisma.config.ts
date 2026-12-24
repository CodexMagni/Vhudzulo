import "dotenv/config";
import { defineConfig } from "prisma/config";

/** Neon's pooled address cannot run migrations, and a sleeping database needs longer than the usual 5 seconds to wake. */
function direct(address: string) {
  if (!address.includes(".neon.tech")) return address;
  const url = new URL(address);
  url.hostname = url.hostname.replace("-pooler.", ".");
  url.searchParams.set("connect_timeout", "30");
  return url.href;
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations", seed: "tsx prisma/seed.ts" },
  // Not env(): `prisma generate` must work before a database is configured.
  datasource: { url: direct(process.env.DATABASE_URL ?? "") },
});
