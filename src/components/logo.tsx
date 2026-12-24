import Link from "@/components/link";

export function LogoMark({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M2 11 12 2.5 22 11" /><path d="M5 9v13h14V9" /><path d="M8.5 11.5 12 18l3.5-6.5" />
    </svg>
  );
}

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link href="/" className={`inline-flex items-center gap-2 text-xl font-bold tracking-tight ${light ? "text-white" : "text-ink"}`}>
      <LogoMark className="size-8" />
      Vhudzulo
    </Link>
  );
}
