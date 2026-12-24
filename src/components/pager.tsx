import Link from "@/components/link";

export const pageNumber = (value: string | string[] | undefined) => Math.min(10_000, Math.max(1, Math.trunc(Number(value)) || 1));

export function Pager({ page, pages, href }: { page: number; pages: number; href: (page: number) => string }) {
  if (pages <= 1) return null;
  const link = "rounded-full bg-white px-5 py-2.5 font-medium hover:bg-mist";
  return (
    <nav aria-label="Pages" className="mt-7 flex items-center justify-center gap-4 text-sm">
      {page > 1 && <Link className={link} href={href(page - 1)}>Previous</Link>}
      <span>Page {page} of {pages}</span>
      {page < pages && <Link className={link} href={href(page + 1)}>Next</Link>}
    </nav>
  );
}
