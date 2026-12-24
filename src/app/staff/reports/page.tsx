import { notFound } from "next/navigation";
import Link from "@/components/link";
import { Pager, pageNumber } from "@/components/pager";
import { Notice } from "@/components/ui/field";
import { formatDateTime, label } from "@/lib/format";
import { requireActor } from "@/server/auth/session";
import { reportQueues } from "@/server/policies";
import { getReportQueue } from "@/server/services/reports";
import { ReportForm } from "./form";

export const metadata = { title: "Reports" };

const NAMES = { OPEN: "Waiting", ESCALATED: "Passed to administrators" };

export default async function ReportsPage({ searchParams }: PageProps<"/staff/reports">) {
  const actor = await requireActor("/staff/reports");
  if (reportQueues(actor).length === 0) notFound();
  const params = await searchParams;
  const page = pageNumber(params.page);
  const { queue, queues, reports, total, pages } = await getReportQueue(actor, { status: params.status === "ESCALATED" ? "ESCALATED" : params.status === "OPEN" ? "OPEN" : undefined, page });
  return (
    <>
      <h1 className="text-3xl">Reports</h1>
      <nav aria-label="Queue" className="my-5 flex flex-wrap gap-5">
        {queues.map((q) => <Link key={q} href={`/staff/reports?status=${q}`} aria-current={q === queue ? "page" : undefined} className={`py-2 font-medium ${q === queue ? "border-b-2 border-ink" : "text-mute hover:text-ink"}`}>{NAMES[q]}{q === queue && ` (${total})`}</Link>)}
      </nav>
      {reports.length === 0 ? <p className="panel text-mute">Nothing is waiting for a decision.</p> : (
        <ul className="max-w-3xl space-y-4">
          {reports.map((r) => (
            <li key={r.id} className="panel">
              <h2 className="text-lg">{r.appealOf ? "Appeal" : label(r.reason)}</h2>
              <p className="text-sm text-mute">{label(r.content.type)} by {r.content.author} about {r.content.href ? <Link className="underline" href={r.content.href}>{r.content.about}</Link> : r.content.about}. {r.appealOf ? "Appealed" : "Reported"} {formatDateTime(r.createdAt)}. Now {r.content.status.toLowerCase()}{r.content.locked && " and locked"}.</p>
              <blockquote className="mt-3 whitespace-pre-line break-words rounded-2xl bg-paper px-4 py-3 leading-7">{r.content.text}</blockquote>
              {r.appealOf && <p className="mt-3 text-sm leading-6"><strong>First decision: {label(r.appealOf.action).toLowerCase()}.</strong> {r.appealOf.reason}</p>}
              {r.details && <p className="mt-3 whitespace-pre-line break-words text-sm leading-6"><strong>{r.appealOf ? "The author says:" : "The reporter says:"}</strong> {r.details}</p>}
              {r.history.map((h) => <p key={h.createdAt.toISOString()} className="mt-3 break-words text-sm leading-6"><strong>{h.moderator.name}, {label(h.action).toLowerCase()}:</strong> {h.reason}</p>)}
              {r.allowed ? <ReportForm id={r.id} isAppeal={r.appealOf !== null} options={r.options} />
                : <div className="mt-4"><Notice>{r.appealOf ? "You wrote this post or made the first decision, so another moderator must decide." : "You wrote this post, so another moderator must decide."}</Notice></div>}
            </li>
          ))}
        </ul>
      )}
      <Pager page={page} pages={pages} href={(n) => `/staff/reports?status=${queue}&page=${n}`} />
    </>
  );
}
