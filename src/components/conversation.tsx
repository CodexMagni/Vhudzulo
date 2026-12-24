import Link from "@/components/link";
import { formatDate, formatDateTime } from "@/lib/format";
import type { Side } from "@/lib/viewings";
import type { getEnquiry, listEnquiries } from "@/server/services/enquiries";
import { Pager } from "./pager";
import { ReplyForm } from "./reply-form";
import { ButtonLink } from "./ui/button";

const STATUS = { seeker: { OPEN: "Sent", REPLIED: "Replied", CLOSED: "Closed" }, provider: { OPEN: "Needs a reply", REPLIED: "Replied", CLOSED: "Closed" } };

export function EnquiryList({ side, page, data }: { side: Side; page: number; data: Awaited<ReturnType<typeof listEnquiries>> }) {
  const base = side === "seeker" ? "/dashboard/enquiries" : "/provide/enquiries";
  if (data.rows.length === 0) {
    return (
      <div className="panel text-center">
        <p className="text-lg font-medium">{side === "seeker" ? "You have not contacted any providers yet." : "Nobody has sent you an enquiry yet."}</p>
        {side === "seeker" && <ButtonLink href="/search" className="mt-5">Browse homes</ButtonLink>}
      </div>
    );
  }
  return (
    <>
      <ul className="space-y-3">
        {data.rows.map((e) => (
          <li key={e.id}>
            <Link href={`${base}/${e.id}`} className="panel flex flex-wrap items-center justify-between gap-2 !p-4 hover:bg-mist">
              <span><span className="block font-medium">{e.title}</span><span className="text-sm text-mute">{e.with}, {formatDate(e.createdAt)}</span></span>
              <span className={`rounded-full px-3 py-1 text-sm ${side === "provider" && e.status === "OPEN" ? "pine-fill text-white" : "bg-mist"}`}>{STATUS[side][e.status]}</span>
            </Link>
          </li>
        ))}
      </ul>
      <Pager page={page} pages={data.pages} href={(n) => `${base}?page=${n}`} />
    </>
  );
}

export function Conversation({ enquiry }: { enquiry: Awaited<ReturnType<typeof getEnquiry>> }) {
  return (
    <div className="max-w-2xl">
      <Link href={enquiry.side === "seeker" ? "/dashboard/enquiries" : "/provide/enquiries"} className="text-sm font-medium underline">All enquiries</Link>
      <h1 className="mt-2 text-3xl">{enquiry.title}</h1>
      <p className="mt-1 text-mute">
        With {enquiry.with}. {enquiry.isPublic ? <Link className="underline" href={`/property/${enquiry.reference}`}>See the property</Link> : "This property is no longer available."}
      </p>
      <ol className="my-6 space-y-3" aria-label="Messages">
        {enquiry.messages.map((m) => (
          <li key={m.id} className={`max-w-[88%] rounded-3xl px-5 py-4 ${m.isSelf ? "pine-fill ml-auto text-white" : "bg-white"}`}>
            <p className="whitespace-pre-line break-words leading-7">{m.message}</p>
            <p className={`mt-1 text-sm ${m.isSelf ? "text-white/80" : "text-mute"}`}>{m.isSelf ? "You" : m.author}, {formatDateTime(m.sentAt)}</p>
          </li>
        ))}
      </ol>
      <ReplyForm enquiryId={enquiry.id} />
      <p className="mt-4 text-sm leading-6 text-mute">Stay safe: never pay a deposit before a viewing, and do not share bank details or identity numbers here.</p>
    </div>
  );
}
