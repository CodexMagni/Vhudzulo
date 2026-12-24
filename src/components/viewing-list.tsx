import Link from "@/components/link";
import { formatDateTime } from "@/lib/format";
import type { Side } from "@/lib/viewings";
import type { listViewings, ViewingRow } from "@/server/services/viewings";
import { Pager } from "./pager";
import { ButtonLink } from "./ui/button";
import { ViewingActions } from "./viewing-actions";

const STATUS: Record<ViewingRow["status"], Record<Side, string>> = {
  REQUESTED: { seeker: "Waiting for an answer", provider: "Needs an answer" },
  RESCHEDULED: { seeker: "New time suggested", provider: "Waiting for them to accept" },
  CONFIRMED: { seeker: "Confirmed", provider: "Confirmed" },
  DECLINED: { seeker: "Declined", provider: "Declined" },
  CANCELLED: { seeker: "Cancelled", provider: "Cancelled" },
  COMPLETED: { seeker: "Completed", provider: "Completed" },
  NO_SHOW: { seeker: "Marked as no-show", provider: "No-show" },
};

export function ViewingList({ side, page, data }: { side: Side; page: number; data: Awaited<ReturnType<typeof listViewings>> }) {
  if (data.rows.length === 0) {
    return (
      <div className="panel text-center">
        <p className="text-lg font-medium">{side === "seeker" ? "You have no viewings planned." : "Nobody has asked for a viewing yet."}</p>
        {side === "seeker" && <ButtonLink href="/search" className="mt-5">Browse homes</ButtonLink>}
      </div>
    );
  }
  return (
    <>
      <ul className="space-y-4">
        {data.rows.map((v) => (
          <li key={v.id} className="panel">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-lg">{v.isPublic ? <Link className="underline" href={`/property/${v.reference}`}>{v.title}</Link> : v.title}</h2>
                <p className="text-sm text-mute">{v.suburb}, with {v.with}</p>
              </div>
              <span className={`rounded-full px-3 py-1 text-sm ${v.status === "CONFIRMED" ? "pine-fill text-white" : "bg-mist"}`}>{STATUS[v.status][side]}</span>
            </div>
            <p className="mt-3 text-lg font-medium">{formatDateTime(v.time)}</p>
            {v.note && <p className="mt-2 whitespace-pre-line break-words rounded-2xl bg-paper px-4 py-3 text-sm leading-6">{v.note.isSelf ? "Your note" : "Their note"}: {v.note.text}</p>}
            <ViewingActions key={v.status + v.time.getTime()} id={v.id} title={v.title} status={v.status} actions={v.actions} />
          </li>
        ))}
      </ul>
      <Pager page={page} pages={data.pages} href={(n) => `${side === "seeker" ? "/dashboard" : "/provide"}/viewings?page=${n}`} />
    </>
  );
}
