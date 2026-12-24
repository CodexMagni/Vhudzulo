"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Notice, SelectField } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { formText, useSubmit } from "@/components/use-submit";
import { formatDate, label } from "@/lib/format";

type CertificateState = "missing" | "expired" | "current";
type Member = { id: string; userId: string; name: string; email: string; role: string; isSelf: boolean; canManage: boolean; certificate: CertificateState };
type Invitation = { id: string; email: string; role: string; expiresAt: Date; canCancel: boolean };

function useAction() {
  const router = useRouter();
  const [done, setDone] = useState("");
  const action = useSubmit();
  const run = async (message: string, ...request: Parameters<typeof action.send>) => {
    setDone("");
    const ok = await action.send(...request);
    if (ok) { setDone(message); router.refresh(); }
    return Boolean(ok);
  };
  const notice = action.problem ? <Notice tone="error">{Object.values(action.fields)[0] ?? action.problem}</Notice> : done ? <Notice>{done}</Notice> : null;
  return { ...action, run, notice };
}

export function InvitePanel({ agencyId, invitations, mayInviteManagers }: { agencyId: string; invitations: Invitation[]; mayInviteManagers: boolean }) {
  const { busy, fields, run, notice } = useAction();
  const url = `/api/agencies/${agencyId}/invitations`;
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const element = event.currentTarget;
    const form = new FormData(element);
    if (await run("The invitation has been sent.", url, "POST", { email: formText(form, "email"), role: mayInviteManagers ? formText(form, "role") : "AGENT" })) element.reset();
  }
  return (
    <section className="panel space-y-4">
      <h2 className="text-xl">Invite someone</h2>
      {notice}
      <form method="post" onSubmit={submit} noValidate className="space-y-4">
        <Field label="Email address" name="email" type="email" autoComplete="off" error={fields.email} />
        {mayInviteManagers && <SelectField label="Role" name="role" defaultValue="AGENT"><option value="AGENT">Agent, manages their own listings</option><option value="MANAGER">Manager, manages agents and all listings</option></SelectField>}
        <SubmitButton disabled={busy}>Send invitation</SubmitButton>
      </form>
      {invitations.length > 0 && <div><h3 className="font-medium">Waiting for an answer</h3>
        <ul className="divide-y divide-mist">{invitations.map((i) => (
          <li key={i.id} className="flex items-center justify-between gap-3 py-2 text-sm"><span className="min-w-0"><span className="block truncate">{i.email}</span><span className="text-mute">{label(i.role)}, until {formatDate(i.expiresAt)}</span></span>
            {i.canCancel && <button type="button" disabled={busy} className="min-h-11 font-medium underline" onClick={() => run("The invitation has been cancelled.", `${url}/${i.id}`, "DELETE")}>Cancel<span className="sr-only"> the invitation to {i.email}</span></button>}
          </li>))}
        </ul></div>}
    </section>
  );
}

export function MembersPanel({ agencyId, members, mayChangeRoles }: { agencyId: string; members: Member[]; mayChangeRoles: boolean }) {
  const { busy, run, notice } = useAction();
  return (
    <section className="panel space-y-3">
      <h2 className="text-xl">Members</h2>
      {notice}
      <ul className="divide-y divide-mist">
        {members.map((m) => {
          const url = `/api/agencies/${agencyId}/members/${m.id}`;
          const others = members.filter((o) => o.id !== m.id);
          return (
            <li key={m.id} className="py-3">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0"><p className="font-medium">{m.name}{m.isSelf && " (you)"}</p><p className="truncate text-sm text-mute">{m.email}</p>
                  {m.role === "AGENT" && m.certificate !== "current" && <p className="text-sm text-danger">Certificate details {m.certificate === "missing" ? "are missing" : "have expired"}</p>}</div>
                <p className="text-sm">{label(m.role)}</p>
              </div>
              {m.canManage && (
                <details><summary className="inline-block min-h-11 cursor-pointer py-2.5 text-sm font-medium underline">Manage<span className="sr-only"> {m.name}</span></summary>
                  <div className="space-y-4 rounded-2xl bg-paper p-4">
                    {mayChangeRoles && <Button variant="quiet" disabled={busy} onClick={() => run(`${m.name}'s role has been changed.`, url, "PATCH", { role: m.role === "AGENT" ? "MANAGER" : "AGENT" })}>Make {m.role === "AGENT" ? "manager" : "agent"}</Button>}
                    <form method="post" className="space-y-3" onSubmit={(e) => { e.preventDefault(); void run(`${m.name} has been removed from the agency.`, url, "PATCH", { deactivate: true, reassignToUserId: formText(new FormData(e.currentTarget), "heir") }); }}>
                      <SelectField id={`heir-${m.id}`} name="heir" label={`Who takes over ${m.name}'s listings?`}>{others.map((o) => <option key={o.id} value={o.userId}>{o.name}</option>)}</SelectField>
                      <SubmitButton variant="danger" disabled={busy}>Remove from agency</SubmitButton>
                    </form>
                  </div>
                </details>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function CertificatePanel({ agencyId, number, expiry }: { agencyId: string; number: string; expiry: string }) {
  const { busy, fields, run, notice } = useAction();
  return (
    <section className="panel space-y-4">
      <div><h2 className="text-xl">Your Fidelity Fund Certificate</h2><p className="mt-1 text-sm text-mute">Needed before your listings can be sent for review.</p></div>
      {notice}
      <form method="post" noValidate className="space-y-4" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); void run("Your certificate details have been saved.", `/api/agencies/${agencyId}/certificate`, "PUT", { certificateNumber: formText(f, "certificateNumber"), certificateExpiry: formText(f, "certificateExpiry") }); }}>
        <Field label="Certificate number" name="certificateNumber" defaultValue={number} error={fields.certificateNumber} />
        <Field label="Expiry date" name="certificateExpiry" type="date" defaultValue={expiry} error={fields.certificateExpiry} />
        <SubmitButton disabled={busy}>Save certificate</SubmitButton>
      </form>
    </section>
  );
}

export function AgencyDetailsPanel({ agencyId, values }: { agencyId: string; values: Record<"name" | "registrationNumber" | "certificateNumber" | "certificateExpiry", string> }) {
  const { busy, fields, run, notice } = useAction();
  return (
    <section className="panel space-y-4">
      <h2 className="text-xl">Agency details</h2>
      {notice}
      <form method="post" noValidate className="space-y-4" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); void run("The agency's details have been saved.", `/api/agencies/${agencyId}`, "PATCH", Object.fromEntries(Object.keys(values).map((k) => [k, formText(f, k)]))); }}>
        <Field id="agency-name" label="Agency name" name="name" defaultValue={values.name} error={fields.name} />
        <Field id="agency-registration" label="Company registration number (optional)" name="registrationNumber" defaultValue={values.registrationNumber} error={fields.registrationNumber} />
        <Field id="agency-certificate" label="Agency's Fidelity Fund Certificate number" name="certificateNumber" defaultValue={values.certificateNumber} error={fields.certificateNumber} />
        <Field id="agency-expiry" label="Agency certificate expiry date" name="certificateExpiry" type="date" defaultValue={values.certificateExpiry} error={fields.certificateExpiry} />
        <SubmitButton disabled={busy}>Save details</SubmitButton>
      </form>
    </section>
  );
}
