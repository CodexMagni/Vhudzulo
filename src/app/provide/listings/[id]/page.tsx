import Link from "@/components/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Header } from "@/components/header";
import { Notice } from "@/components/ui/field";
import { formatDate, label } from "@/lib/format";
import { requireActor } from "@/server/auth/session";
import { AppError } from "@/server/errors";
import { getListingChoices, getListingForEdit } from "@/server/services/listings";
import { ClosePanel } from "./close";
import { ListingEditor } from "./editor";
import { PhotoManager } from "./photos";

export const metadata = { title: "Edit listing" };

const STATUS_HELP: Partial<Record<string, string>> = {
  DRAFT: "Only you and people who manage this listing can see it.",
  PENDING_REVIEW: "A moderator will look at it within one working day. It is not public yet.",
  CHANGES_REQUESTED: "Make the changes below, then send it for review again.",
  EXPIRED: "Its 60 days ended, so it left the site. If the home is still available, check the details and send it for review again.",
  SUSPENDED: "A moderator has hidden it from the public. It cannot be changed for now.",
  PUBLISHED: "It is public. Changing the price, location, photos or category sends it back for review.",
};

export default async function EditListingPage({ params }: PageProps<"/provide/listings/[id]">) {
  const { id } = await params;
  const actor = await requireActor(`/provide/listings/${id}`);
  if (!z.uuid().safeParse(id).success) notFound();
  const listing = await getListingForEdit(actor, id).catch((error) => {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    throw error;
  });
  const choices = await getListingChoices();
  const published = listing.status === "PUBLISHED";
  const showReason = listing.decision && ["CHANGES_REQUESTED", "REJECTED", "SUSPENDED"].includes(listing.status);
  return (
    <>
      <Header actor={actor} />
      <main id="main" className="mx-auto max-w-3xl space-y-5 px-5 py-4">
        <div>
          <Link href="/provide/listings" className="text-sm font-medium underline">My listings</Link>
          <h1 className="mt-2 text-3xl">{listing.values.title}</h1>
          <p className="mt-1 text-mute">{listing.reference}, {listing.advertiser}. <Link className="underline" href={`/property/${listing.reference}`}>Preview</Link></p>
        </div>
        <Notice><strong>{label(listing.status)}.</strong> {STATUS_HELP[listing.status] ?? "This listing can no longer be changed."}</Notice>
        {showReason && <Notice tone="error"><strong>The moderator wrote on {formatDate(listing.decision!.decidedAt)}:</strong> {listing.decision!.reason}</Notice>}
        <PhotoManager listingId={listing.id} photos={listing.photos} published={published} canEdit={listing.canEdit} />
        {listing.closeAs && <ClosePanel id={listing.id} closeAs={listing.closeAs} />}
        <ListingEditor id={listing.id} published={published} canEdit={listing.canEdit} canSubmit={listing.canSubmit} categories={listing.allowedCategories} missing={listing.missing}
          values={listing.values} choices={choices} members={listing.members} />
      </main>
    </>
  );
}
