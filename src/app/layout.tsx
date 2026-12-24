import "@fontsource-variable/figtree";
import type { Metadata, Viewport } from "next";
import Link from "@/components/link";
import { BottomNav } from "@/components/nav";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Vhudzulo: Find a Place. Discover a Community.", template: "%s | Vhudzulo" },
  description: "Homes to buy and rent across South Africa, from agencies and private owners.",
  appleWebApp: { capable: true, title: "Vhudzulo" },
};
export const viewport: Viewport = { themeColor: "#f4f4f6", viewportFit: "cover" };
// Every page is built per request: the security policy in src/proxy.ts needs a fresh code each time.
export const dynamic = "force-dynamic";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-ZA">
      <body className="flex min-h-dvh flex-col">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-white focus:p-3">Skip to content</a>
        <div className="flex-1">{children}</div>
        <footer className="shell flex flex-wrap gap-x-6 gap-y-2 pb-28 pt-12 text-sm text-mute md:pb-10">
          <p className="mr-auto">Vhudzulo. Find a Place. Discover a Community.</p>
          <Link className="underline" href="/legal/terms">Terms</Link>
          <Link className="underline" href="/legal/privacy">Privacy</Link>
          <Link className="underline" href="/legal/community-rules">Community rules</Link>
        </footer>
        <BottomNav />
      </body>
    </html>
  );
}
