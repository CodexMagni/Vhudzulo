import { Building2, Check, ChevronRight, HardHat, Home, KeyRound } from "lucide-react";
import Link from "@/components/link";
import { Header } from "@/components/header";
import { ButtonLink } from "@/components/ui/button";
import { requireActor } from "@/server/auth/session";
import { AgencyForm, ProviderForm } from "./forms";

export const metadata = { title: "Advertise a property" };

const OPTIONS = [
  { key: "seller", type: "PRIVATE_SELLER", title: "Sell my own property", text: "Private seller", icon: Home },
  { key: "landlord", type: "PRIVATE_LANDLORD", title: "Rent out my own property", text: "Private landlord", icon: KeyRound },
  { key: "agency", type: null, title: "Set up an estate agency", text: "Manage agents and shared listings", icon: Building2 },
  { key: "developer", type: "DEVELOPER", title: "Advertise a new development", text: "Property developer", icon: HardHat },
] as const;

export default async function StartPage({ searchParams }: PageProps<"/provide/start">) {
  const { as } = await searchParams;
  const actor = await requireActor(typeof as === "string" ? `/provide/start?as=${encodeURIComponent(as)}` : "/provide/start");
  const chosen = OPTIONS.find((o) => o.key === as);
  const has = (type: string | null) => type !== null && actor.providers.some((p) => p.type === type);
  return (
    <>
      <Header actor={actor} />
      <main id="main" className="mx-auto max-w-xl px-5 py-6">
        {chosen && !has(chosen.type) ? (
          <>
            <Link href="/provide/start" className="text-sm font-medium underline">Choose something else</Link>
            <h1 className="mb-6 mt-3 text-3xl">{chosen.title}</h1>
            <div className="panel">{chosen.type ? <ProviderForm type={chosen.type} name={actor.name} /> : <AgencyForm />}</div>
          </>
        ) : (
          <>
            <h1 className="text-3xl">How will you advertise?</h1>
            <p className="mt-2 leading-7 text-mute">You can add more than one to the same account. To join an existing agency, use the link in the email it sends you.</p>
            <ul className="mt-6 space-y-3">
              {OPTIONS.map(({ key, type, title, text, icon: Icon }) => (
                <li key={key}>
                  <Link href={has(type) ? "/provide/listings" : `/provide/start?as=${key}`} className="panel flex items-center gap-4 !p-4 hover:bg-mist">
                    <span className="pine-fill grid size-12 shrink-0 place-items-center rounded-2xl text-white"><Icon className="size-5" aria-hidden /></span>
                    <span className="flex-1"><span className="block font-medium">{title}</span><span className="block text-sm text-mute">{has(type) ? "Done. See your listings" : text}</span></span>
                    {has(type) ? <Check className="size-5" aria-hidden /> : <ChevronRight className="size-5" aria-hidden />}
                  </Link>
                </li>
              ))}
            </ul>
            {(actor.providers.length > 0 || actor.memberships.length > 0) && <ButtonLink href="/provide/listings/new" arrow className="mt-6 w-full">Add a listing</ButtonLink>}
          </>
        )}
      </main>
    </>
  );
}
