import Link from "@/components/link";
import type { CATEGORIES } from "@/lib/validation/listing";

type Category = (typeof CATEGORIES)[number] | undefined;
const OPTIONS: { value: Category; label: string }[] = [{ value: undefined, label: "All homes" }, { value: "SALE", label: "For sale" }, { value: "RENT", label: "To rent" }, { value: "DEVELOPMENT", label: "Developments" }];

export function CategoryLinks({ current, href }: { current: Category; href: (category: Category) => string }) {
  return (
    <nav aria-label="Listing type" className="-mx-5 my-5 scroll-row px-5 py-1">
      <ul className="flex gap-2">
        {OPTIONS.map((c) => (
          <li key={c.label}>
            <Link href={href(c.value)} aria-current={c.value === current ? "true" : undefined}
              className={`block whitespace-nowrap rounded-full px-5 py-2.5 text-sm font-medium ${c.value === current ? "pine-fill text-white" : "bg-white hover:bg-mist"}`}>{c.label}</Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
