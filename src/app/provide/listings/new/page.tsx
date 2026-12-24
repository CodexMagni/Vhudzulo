import { redirect } from "next/navigation";
import { Header } from "@/components/header";
import { label } from "@/lib/format";
import { requireActor } from "@/server/auth/session";
import { providerMayAdvertise } from "@/server/policies";
import { getListingChoices } from "@/server/services/listings";
import { NewListingForm, type OwnerOption } from "./form";

export const metadata = { title: "Add a listing" };

const CATEGORY_OPTIONS = [{ value: "SALE", label: "A property for sale" }, { value: "RENT", label: "A property to rent" }, { value: "DEVELOPMENT", label: "A new development" }] as const;

export default async function NewListingPage({ searchParams }: PageProps<"/provide/listings/new">) {
  const actor = await requireActor("/provide/listings/new");
  const owners: OwnerOption[] = [
    ...actor.memberships.map((m) => ({ key: m.agencyId, name: m.agencyName, owner: { agencyId: m.agencyId }, categories: [...CATEGORY_OPTIONS] })),
    ...actor.providers.map((p) => ({ key: p.id, name: `Myself, as ${label(p.type).toLowerCase()}`, owner: { providerProfileId: p.id }, categories: CATEGORY_OPTIONS.filter((c) => providerMayAdvertise(p.type, c.value)) })),
  ];
  if (owners.length === 0) redirect("/provide/start");
  const { agency } = await searchParams;
  const { suburbs } = await getListingChoices();
  return (
    <>
      <Header actor={actor} />
      <main id="main" className="mx-auto max-w-xl px-5 py-6">
        <h1 className="text-3xl">Add a listing</h1>
        <p className="mb-6 mt-2 text-mute">Start with the basics. You can add photos and details next.</p>
        <NewListingForm owners={owners} initial={typeof agency === "string" ? agency : owners[0]!.key} suburbs={suburbs} />
      </main>
    </>
  );
}
