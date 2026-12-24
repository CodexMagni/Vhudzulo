"use client";
import { CalendarDays, Heart, Home, MessageSquare, User } from "lucide-react";
import Link from "@/components/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/", label: "Home", icon: Home },
  { href: "/dashboard/favourites", label: "Saved", icon: Heart },
  { href: "/dashboard/enquiries", label: "Enquiries", icon: MessageSquare },
  { href: "/dashboard/viewings", label: "Viewings", icon: CalendarDays },
  { href: "/dashboard", label: "Account", icon: User },
];

/** The phone app's bottom bar. Hidden on wider screens and on pages with one job, such as login. */
export function BottomNav() {
  const path = usePathname();
  if (/^\/(invitations|login|register|verify-email|forgot-password|reset-password|two-factor|accept-terms|property)/.test(path)) return null;
  return (
    <nav aria-label="Main" className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 rounded-[2rem] bg-white/95 p-2 shadow-[0_8px_40px_rgb(23_49_45/0.18)] backdrop-blur md:hidden">
      <ul className="flex justify-between">
        {items.map(({ href, label, icon: Icon }) => {
          const active = path === href || (href === "/" && /^\/(search|areas)/.test(path)) || (href !== "/" && href !== "/dashboard" && path.startsWith(`${href}/`)) || (href === "/dashboard" && /^\/(dashboard\/(profile|security)|staff|agency|provide)/.test(path));
          return (
            <li key={href}>
              <Link href={href} aria-label={label} aria-current={active ? "page" : undefined}
                className={`grid size-12 place-items-center rounded-full transition ${active ? "pine-fill text-white" : "text-ink"}`}>
                <Icon className="size-5" aria-hidden />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Highlights the current page in a row of section links. */
export function Tabs({ items, label }: { items: { href: string; label: string }[]; label: string }) {
  const path = usePathname();
  return (
    <nav aria-label={label} className="-mx-5 scroll-row px-5 py-1">
      <ul className="flex gap-2">
        {items.map((item) => (
          <li key={item.href}>
            <Link href={item.href} aria-current={path === item.href ? "page" : undefined}
              className={`block whitespace-nowrap rounded-full px-5 py-2.5 text-sm font-medium ${path === item.href ? "pine-fill text-white" : "bg-white text-ink hover:bg-mist"}`}>
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
