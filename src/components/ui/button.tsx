import { ArrowRight } from "lucide-react";
import Link from "@/components/link";
import type { ComponentProps, ReactNode } from "react";

const styles = {
  primary: "pine-fill text-white hover:brightness-125",
  quiet: "bg-white text-ink ring-1 ring-line hover:bg-mist",
  danger: "bg-white text-danger ring-1 ring-danger hover:bg-red-50",
};
const base = "inline-flex min-h-12 items-center justify-center gap-3 rounded-2xl px-5 py-3 font-medium transition disabled:opacity-60 disabled:cursor-not-allowed";

type Look = { variant?: keyof typeof styles; arrow?: boolean; children: ReactNode };

const inner = (children: ReactNode, arrow?: boolean) =>
  arrow ? <><span className="flex-1 text-center">{children}</span><ArrowRight className="size-5" aria-hidden /></> : children;

export function Button({ variant = "primary", arrow, children, className = "", type = "button", ...rest }: Look & ComponentProps<"button">) {
  return <button type={type} className={`${base} ${styles[variant]} ${className}`} {...rest}>{inner(children, arrow)}</button>;
}

export function ButtonLink({ variant = "primary", arrow, children, className = "", ...rest }: Look & ComponentProps<typeof Link>) {
  return <Link className={`${base} ${styles[variant]} ${className}`} {...rest}>{inner(children, arrow)}</Link>;
}
