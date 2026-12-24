import { pageNumber } from "@/components/pager";
import { ViewingList } from "@/components/viewing-list";
import { requireActor } from "@/server/auth/session";
import { listViewings } from "@/server/services/viewings";

export const metadata = { title: "Viewings" };

export default async function ViewingsPage({ searchParams }: PageProps<"/dashboard/viewings">) {
  const page = pageNumber((await searchParams).page);
  const actor = await requireActor("/dashboard/viewings");
  return (
    <>
      <h1 className="mb-5 text-3xl">Viewings</h1>
      <ViewingList side="seeker" page={page} data={await listViewings(actor, "seeker", page)} />
    </>
  );
}
