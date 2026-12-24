import type { NextConfig } from "next";

const config: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  // sharp loads its system libraries at run time, which the bundler cannot see.
  outputFileTracingIncludes: { "/**": ["./node_modules/sharp/**/*", "./node_modules/@img/**/*"] },
  // Private and development files must never end up in a release.
  outputFileTracingExcludes: { "/*": [".env*", ".local/**", "tests/**", "deploy/**", "prisma/**", "scripts/**", "*.md"] },
  devIndicators: false,
  agentRules: false,
  experimental: { agentUpgrade: false },
  async headers() {
    return [{
      source: "/(.*)",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ],
    }];
  },
};
export default config;
