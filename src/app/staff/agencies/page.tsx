import { notFound } from "next/navigation";
import { FindForm, searchText } from "@/components/find-form";
import Link from "@/components/link";
import { Pager, pageNumber } from "@/components/pager";
import { formatDate, label } from "@/lib/format";
import { requireActor } from "@/server/auth/session";
import { canManageAgencies, canViewAgencies } from "@/server/policies";
import { listAgencies } from "@/server/services/admin";
import { StatusForm } from "../status-form";

export const metadata = { title: "Agencies" };

export default async function AgenciesPage({ searchParams }: PageProps<"/staff/agencies">) {
  const actor = await requireActor("/staff/agencies");
  if (!canViewAgencies(actor)) notFound();
  const params = await searchParams;
  const [query, page] = [searchText(params.q), pageNumber(params.page)];
  const { agencies, total, pages } = await listAgencies(actor, { query, page });
  return (
    <>
      <h1 className="text-3xl">Agencies</h1>
      <FindForm query={query} label="Agency name or certificate number" />
      <p className="mb-3 text-sm text-mute">{total} {total === 1 ? "agency" : "agencies"}</p>
      <ul className="space-y-3">
        {agencies.map((a) => (
          <li key={a.id} className="panel !p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-base">{a.status === "ACTIVE" ? <Link className="underline" href={`/agencies/${a.slug}`}>{a.name}</Link> : a.name}</h2>
                <p className="text-sm text-mute">Owner: {a.owners.join(", ") || "none"}. {a.members} {a.members === 1 ? "member" : "members"}, {a.publicListings} public {a.publicListings === 1 ? "listing" : "listings"}.</p>
                <p className="text-sm text-mute">Certificate {a.certificateNumber ?? "not given"}{a.certificateExpiry && `, expires ${formatDate(a.certificateExpiry)}`}{a.registrationNumber && `. Registration ${a.registrationNumber}`}</p>
              </div>
              <span className={`rounded-full px-3 py-1 text-sm ${a.status === "ACTIVE" ? "bg-mist" : "bg-red-50 text-danger"}`}>{label(a.status)}</span>
            </div>
            {canManageAgencies(actor) && <StatusForm key={a.status} kind="agencies" id={a.id} name={a.name} suspended={a.status === "SUSPENDED"} />}
          </li>
        ))}
      </ul>
      <Pager page={page} pages={pages} href={(n) => `/staff/agencies?${new URLSearchParams({ ...(query && { q: query }), page: String(n) })}`} />
    </>
  );
}
