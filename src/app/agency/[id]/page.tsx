import Link from "@/components/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Header } from "@/components/header";
import { ListingRows } from "@/components/listing-rows";
import { ButtonLink } from "@/components/ui/button";
import { Notice } from "@/components/ui/field";
import { formatDate } from "@/lib/format";
import { requireActor } from "@/server/auth/session";
import { canViewAgencyWorkspace } from "@/server/policies";
import { getAgencyWorkspace } from "@/server/services/agencies";
import { listManaged } from "@/server/services/properties";
import { AgencyDetailsPanel, CertificatePanel, InvitePanel, MembersPanel } from "./panels";

export const metadata = { title: "Agency" };
const day = (date: Date | null) => date?.toISOString().slice(0, 10) ?? "";

export default async function AgencyPage({ params }: PageProps<"/agency/[id]">) {
  const { id } = await params;
  const actor = await requireActor(`/agency/${id}`);
  if (!z.uuid().safeParse(id).success || !canViewAgencyWorkspace(actor, id)) notFound();
  const [agency, listings] = await Promise.all([getAgencyWorkspace(actor, id), listManaged(actor, id)]);
  const self = agency.members.find((m) => m.isSelf);
  return (
    <>
      <Header actor={actor} />
      <main id="main" className="shell py-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><h1 className="text-3xl">{agency.name}</h1><p className="mt-1 text-mute"><Link className="underline" href={`/agencies/${agency.slug}`}>Public profile</Link></p></div>
          <ButtonLink href={`/provide/listings/new?agency=${id}`}>Add a listing</ButtonLink>
        </div>
        <div className="mt-4">
          {agency.certificate === "current"
            ? <p className="text-sm text-mute">Fidelity Fund Certificate {agency.certificateNumber}, expires {formatDate(agency.certificateExpiry!)}. Entered by the agency, not checked by Vhudzulo.</p>
            : <Notice tone="error">The agency&apos;s Fidelity Fund Certificate {agency.certificate === "expired" ? "has expired" : "details are missing"}. Listings cannot be sent for review until {agency.canEdit ? "you update it" : "the owner updates it"}.</Notice>}
        </div>
        <div className="mt-7 grid items-start gap-7 lg:grid-cols-[1.3fr_1fr]">
          <section><h2 className="mb-3 text-xl">Listings</h2><ListingRows listings={listings} empty="No listings are assigned to you yet." /></section>
          <div className="space-y-5">
            {self?.role === "AGENT" && <CertificatePanel agencyId={id} number={self.certificateNumber ?? ""} expiry={day(self.certificateExpiry)} />}
            <MembersPanel agencyId={id} mayChangeRoles={agency.mayInviteManagers}
              members={agency.members.map((m) => ({ id: m.id, userId: m.user.id, name: m.user.name, email: m.user.email, role: m.role, isSelf: m.isSelf, canManage: m.canManage, certificate: m.certificate }))} />
            {agency.mayInvite && <InvitePanel agencyId={id} invitations={agency.invitations} mayInviteManagers={agency.mayInviteManagers} />}
            {agency.canEdit && <AgencyDetailsPanel agencyId={id} values={{ name: agency.name, registrationNumber: agency.registrationNumber ?? "", certificateNumber: agency.certificateNumber ?? "", certificateExpiry: day(agency.certificateExpiry) }} />}
          </div>
        </div>
      </main>
    </>
  );
}
