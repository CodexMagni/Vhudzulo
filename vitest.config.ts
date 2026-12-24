import path from "node:path";
import { defineConfig } from "vitest/config";

const alias = { "@": path.resolve(import.meta.dirname, "src") };
export default defineConfig({
  test: {
    projects: [
      { resolve: { alias }, test: { name: "unit", include: ["tests/unit/**/*.test.ts"] } },
      {
        resolve: { alias },
        test: {
          name: "integration", include: ["tests/integration/**/*.test.ts"],
          globalSetup: "tests/integration/setup.ts", fileParallelism: false, testTimeout: 20_000, hookTimeout: 60_000,
          env: {
            DATABASE_URL: process.env.TEST_DATABASE_URL ?? "postgresql://vhudzulo:vhudzulo@localhost:54329/vhudzulo_test",
            BETTER_AUTH_SECRET: "only-for-automated-tests-0123456789abcdef", BETTER_AUTH_URL: "http://localhost:3000",
            MAIL_DIR: ".local/mail-test", UPLOAD_DIR: ".local/uploads-test", SMTP_HOST: "",
          },
        },
      },
    ],
  },
});
