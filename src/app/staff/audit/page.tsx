import { notFound } from "next/navigation";
import { searchText } from "@/components/find-form";
import { Pager, pageNumber } from "@/components/pager";
import { Button } from "@/components/ui/button";
import { Field, SelectField } from "@/components/ui/field";
import { formatDateTime, label } from "@/lib/format";
import { requireActor } from "@/server/auth/session";
import { canReadAudit } from "@/server/policies";
import { AUDIT_GROUPS, listAudit, type AuditFilters } from "@/server/services/admin";

export const metadata = { title: "Audit records" };

/** A date typed by a person means a South African day. */
function day(value: string, after = 0) {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00+02:00`) : null;
  return date && !Number.isNaN(date.getTime()) ? new Date(date.getTime() + after * 86_400_000) : undefined;
}

export default async function AuditPage({ searchParams }: PageProps<"/staff/audit">) {
  const actor = await requireActor("/staff/audit");
  if (!canReadAudit(actor)) notFound();
  const params = await searchParams;
  const [query, from, to, page] = [searchText(params.q), searchText(params.from), searchText(params.to), pageNumber(params.page)];
  const group = Object.keys(AUDIT_GROUPS).find((g) => g === params.group) as AuditFilters["group"];
  const { records, total, pages } = await listAudit(actor, { group, query, from: day(from), to: day(to, 1), page });
  const kept = { ...(query && { q: query }), ...(group && { group }), ...(from && { from }), ...(to && { to }) };
  return (
    <>
      <h1 className="text-3xl">Audit records</h1>
      <p className="mt-2 text-mute">Nobody can change or delete these records, including administrators.</p>
      <form className="panel my-5 grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <SelectField label="Kind" name="group" defaultValue={group ?? ""}><option value="">Everything</option>{Object.entries(AUDIT_GROUPS).map(([value, text]) => <option key={value} value={value}>{text}</option>)}</SelectField>
        <Field label="Person or record ID" name="q" defaultValue={query} maxLength={80} />
        <Field label="From" name="from" type="date" defaultValue={from} />
        <Field label="Until" name="to" type="date" defaultValue={to} />
        <Button type="submit">Show</Button>
      </form>
      <p className="mb-3 text-sm text-mute">{total} {total === 1 ? "record" : "records"}</p>
      <ul className="space-y-3">
        {records.map((r) => (
          <li key={r.id} className="panel !p-4">
            <div className="flex flex-wrap justify-between gap-x-4"><p className="font-medium">{label(r.action.replace(/^\w+\./, (g) => `${g.slice(0, -1)} `))}</p><p className="text-sm text-mute">{formatDateTime(r.createdAt)}</p></div>
            <p className="break-all text-sm text-mute">{r.by}. {r.recordType} {r.recordId}</p>
            {r.details.length > 0 && <dl className="mt-1 text-sm">{r.details.map(([k, v]) => <div key={k} className="flex gap-2"><dt className="text-mute">{label(k)}:</dt><dd className="min-w-0 break-words">{v}</dd></div>)}</dl>}
          </li>
        ))}
      </ul>
      <Pager page={page} pages={pages} href={(n) => `/staff/audit?${new URLSearchParams({ ...kept, page: String(n) })}`} />
    </>
  );
}
