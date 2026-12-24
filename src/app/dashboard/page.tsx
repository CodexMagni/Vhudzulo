import { Building2, CalendarDays, ChevronRight, Home, MessageSquare, ShieldCheck } from "lucide-react";
import Link from "@/components/link";
import { ButtonLink } from "@/components/ui/button";
import { ListingGrid } from "@/components/listing-grid";
import { label } from "@/lib/format";
import { requireActor } from "@/server/auth/session";
import { canManageUsers, canReadReviewQueue, canViewUsers } from "@/server/policies";
import { countOwnActivity } from "@/server/services/account";
import { getOutstandingSteps } from "@/server/services/providers";
import { getSuggested } from "@/server/services/suggestions";

export const metadata = { title: "Your account" };

export default async function DashboardPage() {
  const actor = await requireActor("/dashboard");
  const [activity, steps, suggested] = await Promise.all([countOwnActivity(actor), getOutstandingSteps(actor), getSuggested(actor)]);

  const areas = [
    ...(actor.providers.length ? [{ href: "/provide/listings", title: "My listings", text: actor.providers.map((p) => label(p.type)).join(", "), icon: Home }] : []),
    ...(actor.providers.length || actor.memberships.length ? [
      { href: "/provide/enquiries", title: "Enquiries received", text: "Read and answer", icon: MessageSquare },
      { href: "/provide/viewings", title: "Viewings received", text: "Confirm or suggest another time", icon: CalendarDays },
    ] : []),
    ...actor.memberships.map((m) => ({ href: `/agency/${m.agencyId}`, title: m.agencyName, text: `Agency ${m.role.toLowerCase()}`, icon: Building2 })),
    ...(canReadReviewQueue(actor) ? [{ href: "/staff/listings", title: "Listing review", text: "Listings waiting for a decision", icon: ShieldCheck }] : []),
    ...(canViewUsers(actor) ? [{ href: "/staff/users", title: "Users and staff roles", text: canManageUsers(actor) ? "Find people and change roles" : "Find people and check account status", icon: ShieldCheck }] : []),
  ];

  return (
    <div className="space-y-7">
      <h1 className="text-3xl">Hello, {actor.name.split(" ")[0]}</h1>
      {actor.staffNeedsTwoFactor && (
        <div className="panel">
          <h2 className="text-xl">Turn on two-factor login</h2>
          <p className="mt-1 leading-7 text-mute">You have a staff role. The staff area opens once your account is protected with an authenticator app.</p>
          <ButtonLink href="/dashboard/security" className="mt-4">Set it up</ButtonLink>
        </div>
      )}
      {steps.length > 0 && (
        <section className="panel">
          <h2 className="text-xl">Still to do</h2>
          <ul className="mt-2 divide-y divide-mist">{steps.map((s) => <li key={s.text} className="flex flex-wrap items-center justify-between gap-x-4 py-2"><span>{s.text}</span><Link href={s.href} className="py-2 font-medium underline">{s.action}</Link></li>)}</ul>
        </section>
      )}
      <ul className="grid gap-4 sm:grid-cols-3">
        {([["favourites", "Saved homes"], ["enquiries", "Enquiries"], ["viewings", "Viewings"]] as const).map(([key, title]) => (
          <li key={key}>
            <Link href={`/dashboard/${key}`} className="panel flex items-baseline justify-between hover:bg-mist">
              <span className="font-medium">{title}</span><span className="text-3xl font-semibold">{activity[key]}</span>
            </Link>
          </li>
        ))}
      </ul>
      {suggested.length > 0 && (
        <section>
          <div className="mb-3 flex items-baseline justify-between gap-4"><h2 className="text-xl">Homes for you</h2><Link className="py-2 text-sm font-medium underline" href="/welcome?as=seeker">Change what you look for</Link></div>
          <ListingGrid listings={suggested} actor={actor} />
        </section>
      )}
      {areas.length === 0 && steps.length === 0 && <p>Have a property to sell or rent out? <Link className="font-medium underline" href="/provide/start">Advertise it on Vhudzulo</Link>.</p>}
      {areas.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl">Your workspaces</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {areas.map(({ href, title, text, icon: Icon }) => (
              <li key={href}>
                <Link href={href} className="panel flex items-center gap-4 !p-4 hover:bg-mist">
                  <span className="pine-fill grid size-12 shrink-0 place-items-center rounded-2xl text-white"><Icon className="size-5" aria-hidden /></span>
                  <span className="min-w-0 flex-1"><span className="block font-medium">{title}</span><span className="block text-sm text-mute">{text}</span></span>
                  <ChevronRight className="size-5" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
