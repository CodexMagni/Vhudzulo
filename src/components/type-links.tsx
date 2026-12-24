import { Building, Building2, Castle, Home, LandPlot, LayoutGrid, Store, TentTree, Tractor, type LucideIcon } from "lucide-react";
import Link from "@/components/link";
import { label } from "@/lib/format";
import { PROPERTY_TYPES } from "@/lib/validation/listing";

type Type = (typeof PROPERTY_TYPES)[number];
const ICONS: Record<Type, LucideIcon> = { HOUSE: Home, APARTMENT: Building2, TOWNHOUSE: Building, VILLA: Castle, COTTAGE: TentTree, LAND: LandPlot, FARM: Tractor, COMMERCIAL: Store };

/** Property types as a row of icons. */
export function TypeLinks({ current, href }: { current: Type | undefined; href: (type: Type | undefined) => string }) {
  const item = (type: Type | undefined, text: string, Icon: LucideIcon) => (
    <li key={text} className="shrink-0">
      <Link href={href(type)} aria-current={type === current ? "true" : undefined}
        className={`flex min-w-20 flex-col items-center gap-1.5 border-b-2 px-3 pb-3 pt-4 text-sm font-medium ${type === current ? "border-ink text-ink" : "border-transparent text-mute hover:border-line hover:text-ink"}`}>
        <Icon className="size-6" strokeWidth={1.6} aria-hidden />{text}
      </Link>
    </li>
  );
  return (
    <nav aria-label="Property type" className="border-b border-mist bg-white">
      <ul className="shell scroll-row flex gap-1 lg:justify-center lg:gap-4">
        {item(undefined, "All types", LayoutGrid)}
        {PROPERTY_TYPES.map((t) => item(t, label(t), ICONS[t]))}
      </ul>
    </nav>
  );
}
