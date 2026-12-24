/**
 * Creating, editing, submitting and closing listings (LIST-1 to LIST-4).
 *
 * Status changes made here: Draft, Changes requested or Expired (a renewal) -> Pending review, and
 * Published -> Pending review when the price, location, photos or category change.
 *
 * Providers may keep editing while a listing is pending. Every edit moves `updatedAt`, and a
 * moderator decision (moderation.ts) carries the `updatedAt` it was based on and is refused when it has moved.
 */
import type { Prisma } from "@/generated/prisma/client";
import type { ListingStatus } from "@/generated/prisma/enums";
import { HOME_TYPES, MAX_PHOTOS, MIN_DESCRIPTION, type ListingInput, type mediaOrderSchema, type NewListingInput } from "@/lib/validation/listing";
import type { OUTCOMES } from "@/lib/validation/moderation";
import type { z } from "zod";
import { remember } from "@/server/remember";
import { db, type Tx } from "@/server/db";
import { AppError, conflict, forbidden, notFound } from "@/server/errors";
import { canAssignAgent, canCreateListing, canManageListing, canViewListing, providerMayAdvertise, type Actor, type MaybeActor } from "@/server/policies";
import { writeAudit } from "./audit";
import { getCertificateProblems } from "./certificates";
import { deletePhoto, isPhotoKey, readPhoto, storePhoto } from "./photos";
import { reference } from "./properties";

const EDITABLE: ListingStatus[] = ["DRAFT", "CHANGES_REQUESTED", "PENDING_REVIEW", "PUBLISHED", "EXPIRED"];
const SUBMITTABLE: ListingStatus[] = ["DRAFT", "CHANGES_REQUESTED", "EXPIRED"];

const withMedia = { media: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] } } satisfies Prisma.PropertyInclude;
type Row = Prisma.PropertyGetPayload<{ include: typeof withMedia }>;

/** What still has to be filled in before a moderator can look at the listing. */
function missingParts(row: Row) {
  const missing: Record<string, string> = {};
  if (row.description.length < MIN_DESCRIPTION) missing.description = `Describe the property in at least ${MIN_DESCRIPTION} characters.`;
  if (HOME_TYPES.includes(row.type)) {
    if (row.bedrooms === null) missing.bedrooms = "Enter the number of bedrooms.";
    if (row.bathrooms === null) missing.bathrooms = "Enter the number of bathrooms.";
  }
  if (row.type === "LAND" && row.landArea === null) missing.landArea = "Enter the size of the land.";
  if (row.media.length === 0) missing.photos = "Add at least one photo.";
  return missing;
}

/** Locks the listing until the transaction ends, so two changes cannot overwrite each other's status. */
async function lockManaged(tx: Tx, actor: MaybeActor, id: string): Promise<{ actor: Actor; row: Row }> {
  await tx.$queryRaw`SELECT 1 FROM "Property" WHERE "id" = ${id}::uuid FOR UPDATE`;
  const row = await tx.property.findUnique({ where: { id }, include: withMedia });
  if (!actor || !row || !canManageListing(actor, row)) throw notFound();
  return { actor, row };
}

async function lockEditable(tx: Tx, actor: MaybeActor, id: string) {
  const locked = await lockManaged(tx, actor, id);
  if (!EDITABLE.includes(locked.row.status)) throw conflict("This listing can no longer be changed.");
  return locked;
}

/** Every edit ends here: it keeps public and pending listings complete and applies the return-to-review rule. */
async function finishEdit(tx: Tx, actor: Actor, before: Row, material: boolean) {
  const after = await tx.property.update({ where: { id: before.id }, data: { updatedAt: new Date() }, include: withMedia });
  if (after.status === "PENDING_REVIEW" || after.status === "PUBLISHED") {
    const missing = missingParts(after);
    if (Object.keys(missing).length) throw new AppError("VALIDATION", Object.values(missing)[0]!, missing);
  }
  if (material && after.status === "PUBLISHED") {
    await tx.property.update({ where: { id: before.id }, data: { status: "PENDING_REVIEW" } });
    await writeAudit(tx, { actorId: actor.userId, action: "listing.returned_to_review", recordType: "Property", recordId: before.id, details: { from: "PUBLISHED", to: "PENDING_REVIEW" } });
    return { status: "PENDING_REVIEW" as ListingStatus, returnedToReview: true };
  }
  return { status: after.status, returnedToReview: false };
}

async function checkCategory(tx: Tx, providerProfileId: string | null, category: ListingInput["category"]) {
  if (!providerProfileId) return;
  const { type } = await tx.providerProfile.findUniqueOrThrow({ where: { id: providerProfileId }, select: { type: true } });
  if (!providerMayAdvertise(type, category)) {
    const allowed = { PRIVATE_SELLER: "homes for sale", PRIVATE_LANDLORD: "rentals", DEVELOPER: "developments" }[type];
    throw new AppError("VALIDATION", "Check the highlighted fields.", { category: `This profile can advertise ${allowed} only.` });
  }
}
async function checkSuburb(tx: Tx, suburbId: string) {
  if (!(await tx.suburb.count({ where: { id: suburbId } }))) throw new AppError("VALIDATION", "Check the highlighted fields.", { suburbId: "Choose a suburb from the list." });
}

export async function createListing(actor: MaybeActor, { owner, ...input }: NewListingInput) {
  if (!actor || !canCreateListing(actor, owner)) throw notFound();
  const agencyId = "agencyId" in owner ? owner.agencyId : null;
  const providerProfileId = "providerProfileId" in owner ? owner.providerProfileId : null;
  return db.$transaction(async (tx) => {
    await checkCategory(tx, providerProfileId, input.category);
    await checkSuburb(tx, input.suburbId);
    const row = await tx.property.create({
      data: { ...input, description: "", agencyId, providerProfileId, assignedAgentId: agencyId && actor.userId, createdById: actor.userId },
      select: { id: true, number: true },
    });
    await writeAudit(tx, { actorId: actor.userId, action: "listing.created", recordType: "Property", recordId: row.id });
    return { id: row.id, reference: reference(row.number) };
  });
}

export async function updateListing(actor: MaybeActor, id: string, input: ListingInput) {
  const { featureIds, assignedAgentId, privateAddress, videoUrl, ...fields } = input;
  return db.$transaction(async (tx) => {
    const { actor: person, row } = await lockEditable(tx, actor, id);
    await checkCategory(tx, row.providerProfileId, input.category);
    await checkSuburb(tx, input.suburbId);

    let agent = row.assignedAgentId;
    if (row.agencyId && assignedAgentId !== agent) {
      if (!canAssignAgent(person, row.agencyId)) throw forbidden("Only an owner or manager can change who is responsible.");
      const member = await tx.agencyMembership.count({ where: { agencyId: row.agencyId, userId: assignedAgentId ?? undefined, status: "ACTIVE" } });
      if (!assignedAgentId || !member) throw new AppError("VALIDATION", "Check the highlighted fields.", { assignedAgentId: "Choose an active member of the agency." });
      agent = assignedAgentId;
    }

    const ids = [...new Set(featureIds)];
    if (ids.length !== (await tx.feature.count({ where: { id: { in: ids } } }))) throw new AppError("VALIDATION", "Choose features from the list.");
    await tx.propertyFeature.deleteMany({ where: { propertyId: id } });
    await tx.propertyFeature.createMany({ data: ids.map((featureId) => ({ propertyId: id, featureId })) });
    await tx.property.update({ where: { id }, data: { ...fields, privateAddress: privateAddress || null, videoUrl: videoUrl || null, assignedAgentId: agent } });

    const material = !row.price.equals(input.price) || row.rentalPeriod !== input.rentalPeriod || row.category !== input.category ||
      row.suburbId !== input.suburbId || (row.privateAddress ?? "") !== privateAddress;
    return finishEdit(tx, person, row, material);
  });
}

export async function addPhoto(actor: MaybeActor, id: string, data: Buffer) {
  // Checked before the slow image work, then again under the lock.
  await db.$transaction((tx) => lockEditable(tx, actor, id));
  const fileKey = await storePhoto(data);
  try {
    return await db.$transaction(async (tx) => {
      const { actor: person, row } = await lockEditable(tx, actor, id);
      if (row.media.length >= MAX_PHOTOS) throw conflict(`A listing can have ${MAX_PHOTOS} photos. Remove one first.`);
      const photo = await tx.propertyMedia.create({
        data: { propertyId: id, fileKey, isCover: row.media.length === 0, sortOrder: (row.media.at(-1)?.sortOrder ?? -1) + 1 },
        select: { id: true, fileKey: true, altText: true, isCover: true },
      });
      return { photo, ...(await finishEdit(tx, person, row, true)) };
    });
  } catch (error) {
    await deletePhoto(fileKey);
    throw error;
  }
}

/** Order, cover and descriptions. The photos themselves stay the same, so no new review is needed. */
export async function arrangePhotos(actor: MaybeActor, id: string, { photos, coverId }: z.infer<typeof mediaOrderSchema>) {
  return db.$transaction(async (tx) => {
    const { actor: person, row } = await lockEditable(tx, actor, id);
    const sent = new Set(photos.map((p) => p.id));
    if (sent.size !== row.media.length || photos.length !== sent.size || !row.media.every((m) => sent.has(m.id)) || !sent.has(coverId)) {
      throw conflict("The photos have changed. Reload the page and try again.");
    }
    await tx.propertyMedia.updateMany({ where: { propertyId: id }, data: { isCover: false } });
    for (const [sortOrder, p] of photos.entries()) {
      await tx.propertyMedia.update({ where: { id: p.id }, data: { sortOrder, altText: p.altText, isCover: p.id === coverId } });
    }
    return finishEdit(tx, person, row, false);
  });
}

export async function removePhoto(actor: MaybeActor, id: string, mediaId: string) {
  const { fileKey, ...result } = await db.$transaction(async (tx) => {
    const { actor: person, row } = await lockEditable(tx, actor, id);
    const photo = row.media.find((m) => m.id === mediaId);
    if (!photo) throw notFound();
    await tx.propertyMedia.delete({ where: { id: mediaId } });
    const next = row.media.find((m) => m.id !== mediaId);
    if (photo.isCover && next) await tx.propertyMedia.update({ where: { id: next.id }, data: { isCover: true } });
    return { fileKey: photo.fileKey, ...(await finishEdit(tx, person, row, true)) };
  });
  await deletePhoto(fileKey);
  return result;
}

export async function submitListing(actor: MaybeActor, id: string) {
  return db.$transaction(async (tx) => {
    const { actor: person, row } = await lockManaged(tx, actor, id);
    if (!SUBMITTABLE.includes(row.status)) throw conflict(row.status === "PENDING_REVIEW" ? "This listing is already waiting for review." : "This listing cannot be submitted.");
    const missing = missingParts(row);
    if (Object.keys(missing).length) throw new AppError("VALIDATION", "The listing is not complete yet.", missing);
    if (row.agencyId) {
      const { agency, agent } = await getCertificateProblems(tx, row.agencyId, row.assignedAgentId);
      if (agency || agent) throw conflict(`${agency ?? agent} Update it on the agency page, then submit again.`);
    }
    await tx.property.update({ where: { id }, data: { status: "PENDING_REVIEW" } });
    await writeAudit(tx, { actorId: person.userId, action: "listing.submitted", recordType: "Property", recordId: id, details: { from: row.status, to: "PENDING_REVIEW" } });
    return { status: "PENDING_REVIEW" as const };
  });
}

const OUTCOME_FOR = { SALE: "SOLD", DEVELOPMENT: "SOLD", RENT: "RENTED" } as const;

/** Published -> Sold, Rented or Withdrawn (LIST-4). The listing leaves the site and stays in the history. */
export async function closeListing(actor: MaybeActor, id: string, outcome: (typeof OUTCOMES)[number]) {
  return db.$transaction(async (tx) => {
    const { actor: person, row } = await lockManaged(tx, actor, id);
    if (row.status !== "PUBLISHED") throw conflict("Only a published listing can be closed.");
    if (outcome !== "WITHDRAWN" && outcome !== OUTCOME_FOR[row.category]) throw new AppError("VALIDATION", row.category === "RENT" ? "A rental is marked as rented, not sold." : "A sale is marked as sold, not rented.");
    await tx.property.update({ where: { id }, data: { status: outcome } });
    await writeAudit(tx, { actorId: person.userId, action: `listing.${outcome.toLowerCase()}`, recordType: "Property", recordId: id, details: { from: "PUBLISHED", to: outcome } });
    return { status: outcome };
  });
}

/** Everything the editor shows. */
export async function getListingForEdit(actor: MaybeActor, id: string) {
  const row = await db.property.findUnique({
    where: { id },
    include: {
      ...withMedia, features: { select: { featureId: true } }, agency: { select: { name: true } }, providerProfile: { select: { type: true, displayName: true } },
      decisions: { orderBy: { decidedAt: "desc" }, take: 1, select: { decision: true, reason: true, decidedAt: true } },
    },
  });
  if (!actor || !row || !canManageListing(actor, row)) throw notFound();
  const mayAssign = canAssignAgent(actor, row.agencyId);
  const members = row.agencyId && mayAssign
    ? await db.agencyMembership.findMany({ where: { agencyId: row.agencyId, status: "ACTIVE" }, orderBy: { startedAt: "asc" }, select: { user: { select: { id: true, name: true } } } })
    : [];
  const certificates = row.agencyId ? await getCertificateProblems(db, row.agencyId, row.assignedAgentId) : { agency: null, agent: null };
  return {
    id: row.id, reference: reference(row.number), status: row.status, agencyId: row.agencyId, advertiser: row.agency?.name ?? row.providerProfile!.displayName,
    allowedCategories: (["SALE", "RENT", "DEVELOPMENT"] as const).filter((c) => !row.providerProfile || providerMayAdvertise(row.providerProfile.type, c)),
    decision: row.decisions[0] ?? null,
    canEdit: EDITABLE.includes(row.status), canSubmit: SUBMITTABLE.includes(row.status), closeAs: row.status === "PUBLISHED" ? OUTCOME_FOR[row.category] : null,
    missing: [...Object.values(missingParts(row)), certificates.agency, certificates.agent].filter((m): m is string => Boolean(m)),
    members: members.map((m) => m.user),
    photos: row.media.map((m) => ({ id: m.id, fileKey: m.fileKey, altText: m.altText, isCover: m.isCover })),
    values: {
      title: row.title, category: row.category, type: row.type, suburbId: row.suburbId, price: row.price.toNumber(), rentalPeriod: row.rentalPeriod,
      description: row.description, negotiable: row.negotiable, bedrooms: row.bedrooms, bathrooms: row.bathrooms?.toNumber() ?? null, parking: row.parking,
      floorArea: row.floorArea, landArea: row.landArea, privateAddress: row.privateAddress ?? "", showAddress: row.showAddress, videoUrl: row.videoUrl ?? "",
      featureIds: row.features.map((f) => f.featureId), assignedAgentId: row.assignedAgentId,
    } satisfies ListingInput,
  };
}

export const getListingChoices = remember(async () => {
  const [suburbs, features] = await Promise.all([
    db.suburb.findMany({ orderBy: [{ city: { name: "asc" } }, { name: "asc" }], select: { id: true, name: true, city: { select: { name: true, province: { select: { name: true } } } } } }),
    db.feature.findMany({ orderBy: [{ group: "asc" }, { name: "asc" }], select: { id: true, name: true, group: true } }),
  ]);
  return { suburbs: suburbs.map((s) => ({ id: s.id, name: s.name, place: `${s.city.name}, ${s.city.province.name}` })), features };
});
export type ListingChoices = Awaited<ReturnType<typeof getListingChoices>>;

/** A photo is exactly as private as its listing. */
export async function getPhoto(actor: MaybeActor, key: string) {
  if (!isPhotoKey(key)) throw notFound();
  const photo = await db.propertyMedia.findFirst({ where: { fileKey: key.replace("-small", "") }, select: { property: true } });
  if (!photo || !canViewListing(actor, photo.property)) throw notFound();
  return readPhoto(key).catch(() => { throw notFound(); });
}
