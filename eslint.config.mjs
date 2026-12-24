import next from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";

const databaseMessage = "Pages and routes call a service, and the service checks a policy first.";
const config = [
  { ignores: [".next/**", "src/generated/**", ".local/**", "playwright-report/**", "test-results/**", "next-env.d.ts"] },
  ...next,
  ...typescript,
  // Full page loads are deliberate after logging in or out: every part of the page must see the new session.
  { rules: { "@next/next/no-location-assign-relative-destination": "off" } },
  {
    // Section 5: pages and API routes never query the database directly.
    files: ["src/app/**", "src/components/**"],
    ignores: ["src/app/api/health/**"],
    rules: { "no-restricted-imports": ["error", { paths: [{ name: "@/server/db", message: databaseMessage }, { name: "@/generated/prisma/client", message: databaseMessage }] }] },
  },
];
export default config;
