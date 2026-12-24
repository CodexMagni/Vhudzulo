import Link from "@/components/link";
import { notFound } from "next/navigation";
import { Pager, pageNumber } from "@/components/pager";
import { formatDateTime, label } from "@/lib/format";
import { requireActor } from "@/server/auth/session";
import { canReadReviewQueue } from "@/server/policies";
import { getReviewQueue, QUEUES } from "@/server/services/moderation";
import { reference } from "@/server/services/properties";

export const metadata = { title: "Listing review" };

const NAMES = { PENDING_REVIEW: "Waiting", PUBLISHED: "Published", SUSPENDED: "Suspended" };

export default async function ReviewQueuePage({ searchParams }: PageProps<"/staff/listings">) {
  const actor = await requireActor("/staff/listings");
  if (!canReadReviewQueue(actor)) notFound();
  const params = await searchParams;
  const status = QUEUES.find((q) => q === params.status) ?? "PENDING_REVIEW";
  const page = pageNumber(params.page);
  const { listings, total, pages } = await getReviewQueue(actor, { status, page });
  return (
    <>
      <h1 className="text-3xl">Listing review</h1>
      <nav aria-label="Queue" className="my-5 flex flex-wrap gap-5">
        {QUEUES.map((q) => <Link key={q} href={`/staff/listings?status=${q}`} aria-current={q === status ? "page" : undefined} className={`py-2 font-medium ${q === status ? "border-b-2 border-ink" : "text-mute hover:text-ink"}`}>{NAMES[q]}{q === status && ` (${total})`}</Link>)}
      </nav>
      {listings.length === 0 ? <p className="panel text-mute">{status === "PENDING_REVIEW" ? "Nothing is waiting for review." : "There are no listings here."}</p> : (
        <ul className="space-y-3">{listings.map((p) => (
          <li key={p.id}><Link href={`/staff/listings/${reference(p.number)}`} className="panel flex flex-wrap items-center justify-between gap-2 !p-4 hover:bg-mist">
            <span><span className="block font-medium">{p.title}</span><span className="text-sm text-mute">{p.agency?.name ?? p.providerProfile?.displayName}, {p.suburb.name}, {p.suburb.city.name}</span></span>
            <span className="text-sm">{label(p.category)}, {status === "PENDING_REVIEW" ? "waiting since" : "changed"} {formatDateTime(p.updatedAt)}</span>
          </Link></li>))}
        </ul>
      )}
      <Pager page={page} pages={pages} href={(n) => `/staff/listings?status=${status}&page=${n}`} />
    </>
  );
}
