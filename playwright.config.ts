import { defineConfig, devices } from "@playwright/test";

// Tests run against the production build: `npm run build` first.
const url = "http://localhost:3100";

/** E2E_FAR=3 allows three times as long, for a database on another continent. */
const far = Number(process.env.E2E_FAR ?? 1);

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000 * far,
  // One at a time: the site, the database and two browsers together overload an 8 GB computer.
  workers: 1,
  expect: { timeout: 10_000 * far },
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: { baseURL: url, trace: "retain-on-failure", channel: process.env.PW_CHANNEL },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    // The smallest supported screen in the System Documentation.
    { name: "phone", use: { ...devices["Pixel 7"], viewport: { width: 360, height: 740 } } },
  ],
  webServer: {
    command: "node scripts/e2e-server.mjs", url: `${url}/api/health`, reuseExistingServer: !process.env.CI, timeout: 150_000,
    env: { BETTER_AUTH_URL: url, PORT: "3100" },
  },
});
