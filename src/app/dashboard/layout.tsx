import { Header } from "@/components/header";
import { Tabs } from "@/components/nav";
import { requireActor } from "@/server/auth/session";

const TABS = [
  { href: "/dashboard", label: "Overview" },
  { href: "/dashboard/favourites", label: "Saved homes" },
  { href: "/dashboard/enquiries", label: "Enquiries" },
  { href: "/dashboard/viewings", label: "Viewings" },
  { href: "/dashboard/posts", label: "My posts" },
  { href: "/dashboard/profile", label: "Profile" },
  { href: "/dashboard/security", label: "Security" },
];

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const actor = await requireActor("/dashboard");
  return (
    <>
      <Header actor={actor} />
      <main id="main" className="shell py-4">
        <Tabs items={TABS} label="Your account" />
        <div className="mt-7">{children}</div>
      </main>
    </>
  );
}
