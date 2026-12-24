import { ChevronRight } from "lucide-react";
import { Header } from "@/components/header";
import Link from "@/components/link";
import { roleForm, ROLES } from "@/components/roles";
import { ButtonLink } from "@/components/ui/button";
import { requireActor } from "@/server/auth/session";
import { getOwnProfile, listProvinces } from "@/server/services/account";
import { SeekerForm } from "./form";

export const metadata = { title: "Welcome" };

export default async function WelcomePage({ searchParams }: PageProps<"/welcome">) {
  const { as } = await searchParams;
  const actor = await requireActor(as === "seeker" || as === "agent" ? `/welcome?as=${as}` : "/welcome");
  const back = <Link href="/welcome" className="text-sm font-medium underline">Choose something else</Link>;
  if (as === "seeker") {
    const [profile, provinces] = await Promise.all([getOwnProfile(actor), listProvinces()]);
    return (
      <Shell actor={actor}>
        {back}
        <h1 className="mb-2 mt-3 text-3xl">What are you looking for?</h1>
        <p className="mb-6 leading-7 text-mute">We use this to suggest homes. You can skip any question.</p>
        <SeekerForm provinces={provinces} initial={{ phone: profile.phone ?? "", lookingFor: profile.lookingFor ?? "", lookingInId: profile.lookingInId ?? "" }} />
      </Shell>
    );
  }
  if (as === "agent") {
    return (
      <Shell actor={actor}>
        {back}
        <h1 className="mb-4 mt-3 text-3xl">Join your agency</h1>
        <div className="panel space-y-4 leading-7">
          <p>Ask your agency’s owner to invite <strong className="break-all">{actor.email}</strong> on their agency page. We will email you a link to accept.</p>
          <p className="text-mute">If your agency is not on Vhudzulo yet, its owner can <Link className="font-medium text-ink underline" href="/provide/start?as=agency">set it up</Link>.</p>
          <ButtonLink href="/dashboard" arrow className="w-full">Go to your account</ButtonLink>
        </div>
      </Shell>
    );
  }
  return (
    <Shell actor={actor}>
      <h1 className="text-3xl">Welcome, {actor.name.split(" ")[0]}</h1>
      <p className="mt-2 leading-7 text-mute">What would you like to do? You can add more later with the same account.</p>
      <ul className="mt-6 space-y-3">
        {ROLES.map(({ key, title, text, icon: Icon }) => (
          <li key={key}>
            <Link href={roleForm(key)} className="panel flex items-center gap-4 !p-4 hover:bg-mist">
              <span className="pine-fill grid size-12 shrink-0 place-items-center rounded-2xl text-white"><Icon className="size-5" aria-hidden /></span>
              <span className="flex-1"><span className="block font-medium">{title}</span><span className="block text-sm text-mute">{text}</span></span>
              <ChevronRight className="size-5" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </Shell>
  );
}

const Shell = ({ actor, children }: { actor: Awaited<ReturnType<typeof requireActor>>; children: React.ReactNode }) => (
  <><Header actor={actor} /><main id="main" className="mx-auto max-w-xl px-5 py-6">{children}</main></>
);
