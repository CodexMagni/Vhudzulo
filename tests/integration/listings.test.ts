/** Day 2: providers, agencies, listings and the wall between agencies. */
import { randomUUID } from "node:crypto";
import { access, readdir, readFile } from "node:fs/promises";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { LEGAL_VERSIONS } from "@/lib/legal";
import { listingSchema, newListingSchema, type ListingInput } from "@/lib/validation/listing";
import { agencySchema, providerSchema } from "@/lib/validation/provider";
import { loadActor } from "@/server/auth/actor";
import { db } from "@/server/db";
import type { Actor } from "@/server/policies";
import * as agencies from "@/server/services/agencies";
import * as listings from "@/server/services/listings";
import { getListing, listManaged, listPublished } from "@/server/services/properties";
import { becomeProvider, getOutstandingSteps } from "@/server/services/providers";

const hidden = { code: "NOT_FOUND" };
const terms = { acceptTerms: true, termsVersion: LEGAL_VERSIONS.PROVIDER_TERMS };
const certificate = { certificateNumber: "TEST-1", certificateExpiry: "2099-12-31" };
const run = randomUUID().slice(0, 8);
let suburbId = "", otherSuburbId = "", photo: Buffer;

/** A verified person who holds nothing yet. `me()` reloads them, as every request does. */
async function person(name: string) {
  const { id, email } = await db.user.create({ data: { name, email: `${name.toLowerCase()}-${run}@vhudzulo.test`, emailVerified: true } });
  return { id, email, me: async () => (await loadActor(id))! as Actor };
}
type Person = Awaited<ReturnType<typeof person>>;

async function mailedToken(to: string) {
  const file = (await readdir(".local/mail-test")).filter((f) => f.endsWith(`-${to}.json`)).sort().at(-1);
  return new URL(JSON.parse(await readFile(`.local/mail-test/${file}`, "utf8")).url).pathname.split("/").at(-1)!;
}
async function agencyWith(name: string) {
  const [owner, manager, agent] = await Promise.all([person(`${name}Owner`), person(`${name}Manager`), person(`${name}Agent`)]);
  const { id } = await agencies.createAgency(await owner.me(), { name: `${name} ${run}`, registrationNumber: "", ...certificate, ...terms } as Parameters<typeof agencies.createAgency>[1]);
  for (const [who, role] of [[manager, "MANAGER"], [agent, "AGENT"]] as const) {
    await agencies.inviteMember(await owner.me(), id, { email: who.email, role });
    await agencies.acceptInvitation(await who.me(), await mailedToken(who.email));
  }
  await agencies.updateOwnCertificate(await agent.me(), id, certificate);
  return { id, owner, manager, agent };
}
const basics = (extra: object = {}) => ({ title: "Test family home", category: "SALE" as const, type: "HOUSE" as const, suburbId, price: 1_500_000, rentalPeriod: null, ...extra });
const valuesOf = async (who: Person, id: string) => (await listings.getListingForEdit(await who.me(), id)).values as ListingInput;
const edit = async (who: Person, id: string, change: Partial<ListingInput>) => listings.updateListing(await who.me(), id, { ...(await valuesOf(who, id)), ...change });
const complete = { description: "A clear and honest description of this property for the test.", bedrooms: 3, bathrooms: 2 };
const statusOf = async (id: string) => (await db.property.findUniqueOrThrow({ where: { id } })).status;

let A: Awaited<ReturnType<typeof agencyWith>>, B: typeof A, seller: Person, sellerProfile = "", listingA = "";

beforeAll(async () => {
  const suburbs = await db.suburb.findMany({ take: 2 });
  [suburbId, otherSuburbId] = [suburbs[0]!.id, suburbs[1]!.id];
  photo = await sharp({ create: { width: 2400, height: 1600, channels: 3, background: "#446655" } }).withExif({ IFD3: { GPSLatitude: "26/1 12/1 0/1" }, IFD0: { Copyright: "secret-place" } }).jpeg().toBuffer();
  A = await agencyWith("Alpha");
  B = await agencyWith("Bravo");
  seller = await person("Seller");
  sellerProfile = (await becomeProvider(await seller.me(), { type: "PRIVATE_SELLER", displayName: "Seller", contactPhone: "", ...terms } as Parameters<typeof becomeProvider>[1])).id;
  listingA = (await listings.createListing(await A.agent.me(), { ...basics(), owner: { agencyId: A.id } })).id;
});
afterAll(() => db.$disconnect());

describe("provider onboarding", () => {
  it("needs the provider terms, records them and happens once per type", async () => {
    expect(providerSchema.safeParse({ type: "PRIVATE_SELLER", displayName: "X Y", contactPhone: "", ...terms, acceptTerms: false }).success).toBe(false);
    expect(await db.consent.count({ where: { userId: seller.id, document: "PROVIDER_TERMS", version: LEGAL_VERSIONS.PROVIDER_TERMS } })).toBe(1);
    await expect(becomeProvider(await seller.me(), { type: "PRIVATE_SELLER", displayName: "Again", contactPhone: "", ...terms } as Parameters<typeof becomeProvider>[1])).rejects.toMatchObject({ code: "CONFLICT" });
    expect((await seller.me()).providers).toHaveLength(1);
  });
  it("refuses an expired agency certificate", () => {
    const form = { name: "Agency", registrationNumber: "", ...certificate, ...terms };
    expect(agencySchema.safeParse(form).success).toBe(true);
    expect(agencySchema.safeParse({ ...form, certificateExpiry: "2020-01-01" }).success).toBe(false);
  });
  it("a seller can advertise sales only", async () => {
    const rental = basics({ category: "RENT", rentalPeriod: "MONTH" });
    await expect(listings.createListing(await seller.me(), { ...rental, owner: { providerProfileId: sellerProfile } })).rejects.toMatchObject({ code: "VALIDATION" });
  });
});

describe("invitations", () => {
  it("only the invited email can accept, once, and the link is stored only as a hash", async () => {
    const [invited, stranger] = await Promise.all([person("Invited"), person("Stranger")]);
    await agencies.inviteMember(await A.owner.me(), A.id, { email: invited.email, role: "AGENT" });
    const token = await mailedToken(invited.email);
    expect(await db.agencyInvitation.count({ where: { tokenHash: token } })).toBe(0);
    await expect(agencies.acceptInvitation(null, token)).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
    await expect(agencies.acceptInvitation(await stranger.me(), token)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(agencies.acceptInvitation(await invited.me(), "made-up")).rejects.toMatchObject(hidden);
    const attempts = await Promise.allSettled([agencies.acceptInvitation(await invited.me(), token), agencies.acceptInvitation(await invited.me(), token)]);
    expect(attempts.filter((a) => a.status === "fulfilled")).toHaveLength(1);
    const m = await db.agencyMembership.findFirstOrThrow({ where: { agencyId: A.id, userId: invited.id } });
    expect(m).toMatchObject({ role: "AGENT", status: "ACTIVE", invitedById: A.owner.id });
    expect((await agencies.getAgencyWorkspace(await invited.me(), A.id)).id).toBe(A.id);
  });
  it("an expired, cancelled or replaced invitation does not work", async () => {
    const late = await person("Late");
    const invite = async () => { await agencies.inviteMember(await A.owner.me(), A.id, { email: late.email, role: "AGENT" }); return mailedToken(late.email); };
    const first = await invite();
    const second = await invite();
    await expect(agencies.acceptInvitation(await late.me(), first)).rejects.toMatchObject(hidden);
    const row = await db.agencyInvitation.findFirstOrThrow({ where: { email: late.email } });
    await db.agencyInvitation.update({ where: { id: row.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    await expect(agencies.acceptInvitation(await late.me(), second)).rejects.toMatchObject(hidden);
    const third = await invite();
    const open = await db.agencyInvitation.findFirstOrThrow({ where: { email: late.email, expiresAt: { gt: new Date() } } });
    await expect(agencies.cancelInvitation(await B.owner.me(), B.id, open.id)).rejects.toMatchObject(hidden);
    await agencies.cancelInvitation(await A.manager.me(), A.id, open.id);
    await expect(agencies.acceptInvitation(await late.me(), third)).rejects.toMatchObject(hidden);
  });
  it("managers invite agents, not managers, and agents invite nobody", async () => {
    const email = `nobody-${run}@vhudzulo.test`;
    await expect(agencies.inviteMember(await A.manager.me(), A.id, { email, role: "MANAGER" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(agencies.inviteMember(await A.agent.me(), A.id, { email, role: "AGENT" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(await db.agencyInvitation.count({ where: { email } })).toBe(0);
    expect((await agencies.getAgencyWorkspace(await A.agent.me(), A.id)).invitations).toEqual([]);
  });
});

describe("agency isolation", () => {
  it("nobody from agency B, and no outsider, can touch agency A", async () => {
    const memberA = (await agencies.getAgencyWorkspace(await A.owner.me(), A.id)).members.find((m) => m.user.id === A.agent.id)!;
    const mediaId = randomUUID();
    for (const outsider of [B.owner, B.manager, B.agent, seller]) {
      const me = await outsider.me();
      const values = await valuesOf(A.agent, listingA);
      const attempts: [string, () => Promise<unknown>][] = [
        ["open the workspace", () => agencies.getAgencyWorkspace(me, A.id)],
        ["edit the agency", () => agencies.updateAgency(me, A.id, { name: "Hacked", registrationNumber: "", ...certificate })],
        ["invite", () => agencies.inviteMember(me, A.id, { email: me.email, role: "AGENT" })],
        ["set a certificate", () => agencies.updateOwnCertificate(me, A.id, certificate)],
        ["change a member", () => agencies.changeMember(me, A.id, memberA.id, { role: "MANAGER" })],
        ["remove a member", () => agencies.changeMember(me, A.id, memberA.id, { deactivate: true, reassignToUserId: me.userId })],
        ["create a listing", () => listings.createListing(me, { ...basics(), owner: { agencyId: A.id } })],
        ["open the editor", () => listings.getListingForEdit(me, listingA)],
        ["edit a listing", () => listings.updateListing(me, listingA, values)],
        ["add a photo", () => listings.addPhoto(me, listingA, photo)],
        ["arrange photos", () => listings.arrangePhotos(me, listingA, { photos: [], coverId: mediaId })],
        ["remove a photo", () => listings.removePhoto(me, listingA, mediaId)],
        ["submit", () => listings.submitListing(me, listingA)],
      ];
      for (const [what, attempt] of attempts) await expect(attempt(), what).rejects.toMatchObject(hidden);
      expect(await listManaged(me, A.id)).toEqual([]);
    }
  });
  it("a member of agency A cannot be managed through agency B", async () => {
    const memberA = await db.agencyMembership.findFirstOrThrow({ where: { agencyId: A.id, userId: A.agent.id } });
    await expect(agencies.changeMember(await B.owner.me(), B.id, memberA.id, { role: "MANAGER" })).rejects.toMatchObject(hidden);
  });
  it("agents manage their own listings, while owners and managers see all of them", async () => {
    const { id } = await listings.createListing(await A.owner.me(), { ...basics({ title: "Owner's listing" }), owner: { agencyId: A.id } });
    await expect(listings.getListingForEdit(await A.agent.me(), id)).rejects.toMatchObject(hidden);
    expect((await listManaged(await A.agent.me(), A.id)).map((l) => l.id)).toEqual([listingA]);
    expect((await listManaged(await A.manager.me(), A.id)).map((l) => l.id)).toEqual(expect.arrayContaining([listingA, id]));
    await expect(edit(A.agent, listingA, { assignedAgentId: A.owner.id })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(edit(A.owner, id, { assignedAgentId: B.agent.id })).rejects.toMatchObject({ code: "VALIDATION" });
    await edit(A.manager, id, { assignedAgentId: A.agent.id });
    expect((await listings.getListingForEdit(await A.agent.me(), id)).id).toBe(id);
  });
  it("a removed agent loses access at once and the listings move", async () => {
    const leaver = await person("Leaver");
    await agencies.inviteMember(await A.owner.me(), A.id, { email: leaver.email, role: "AGENT" });
    await agencies.acceptInvitation(await leaver.me(), await mailedToken(leaver.email));
    const { id } = await listings.createListing(await leaver.me(), { ...basics({ title: "Leaver's listing" }), owner: { agencyId: A.id } });
    const membership = await db.agencyMembership.findFirstOrThrow({ where: { userId: leaver.id } });
    await expect(agencies.changeMember(await A.owner.me(), A.id, membership.id, { deactivate: true, reassignToUserId: B.agent.id })).rejects.toMatchObject({ code: "CONFLICT" });
    await agencies.changeMember(await A.manager.me(), A.id, membership.id, { deactivate: true, reassignToUserId: A.agent.id });
    await expect(listings.getListingForEdit(await leaver.me(), id)).rejects.toMatchObject(hidden);
    expect(await db.property.findUniqueOrThrow({ where: { id } })).toMatchObject({ assignedAgentId: A.agent.id, createdById: leaver.id });
    expect(await db.agencyMembership.findUniqueOrThrow({ where: { id: membership.id } })).toMatchObject({ status: "DEACTIVATED", endedAt: expect.any(Date) });
  });
  it("nobody removes or demotes the owner, and agents change nobody", async () => {
    const owner = await db.agencyMembership.findFirstOrThrow({ where: { agencyId: A.id, role: "OWNER" } });
    const manager = await db.agencyMembership.findFirstOrThrow({ where: { agencyId: A.id, role: "MANAGER" } });
    for (const who of [A.owner, A.manager, A.agent]) await expect(agencies.changeMember(await who.me(), A.id, owner.id, { role: "AGENT" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(agencies.changeMember(await A.agent.me(), A.id, manager.id, { role: "AGENT" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(agencies.updateAgency(await A.manager.me(), A.id, { name: "New", registrationNumber: "", ...certificate })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

describe("photos", () => {
  it("are resized, stripped of hidden data and as private as their listing", async () => {
    const { photo: saved } = await listings.addPhoto(await A.agent.me(), listingA, photo);
    expect(saved.isCover).toBe(true);
    const large = await sharp(await listings.getPhoto(await A.agent.me(), saved.fileKey)).metadata();
    expect([large.format, large.width, large.exif]).toEqual(["webp", 1800, undefined]);
    expect((await sharp(await listings.getPhoto(await A.owner.me(), saved.fileKey.replace(".webp", "-small.webp"))).metadata()).width).toBe(800);
    for (const outsider of [null, await B.owner.me(), await seller.me()]) await expect(listings.getPhoto(outsider, saved.fileKey)).rejects.toMatchObject(hidden);
    for (const key of ["../../.env", "..%2F.env", "demo/villa-dusk.webp"]) await expect(listings.getPhoto(await A.agent.me(), key)).rejects.toMatchObject(hidden);
  });
  it("files that are not photos are refused, whatever they are called", async () => {
    const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><script>alert(1)</script></svg>`);
    for (const bad of [Buffer.from("hello"), Buffer.alloc(0), svg, photo.subarray(0, 900)]) await expect(listings.addPhoto(await A.agent.me(), listingA, bad)).rejects.toMatchObject({ code: "VALIDATION" });
  });
  it("can be reordered, given a new cover and removed", async () => {
    const me = await A.agent.me();
    await listings.addPhoto(me, listingA, photo);
    await listings.addPhoto(me, listingA, photo);
    const before = (await listings.getListingForEdit(me, listingA)).photos;
    const order = [before[2]!, before[0]!, before[1]!];
    await listings.arrangePhotos(me, listingA, { photos: order.map((p, i) => ({ id: p.id, altText: `View ${i}` })), coverId: before[2]!.id });
    const after = (await listings.getListingForEdit(me, listingA)).photos;
    expect(after.map((p) => [p.id, p.altText, p.isCover])).toEqual(order.map((p, i) => [p.id, `View ${i}`, i === 0]));
    await expect(listings.arrangePhotos(me, listingA, { photos: [{ id: before[0]!.id, altText: "" }], coverId: before[0]!.id })).rejects.toMatchObject({ code: "CONFLICT" });
    await listings.removePhoto(me, listingA, before[2]!.id);
    expect((await listings.getListingForEdit(me, listingA)).photos.map((p) => p.isCover)).toEqual([true, false]);
    await expect(access(`.local/uploads-test/${before[2]!.fileKey}`)).rejects.toThrow();
  });
});

describe("submission and status rules", () => {
  it("a draft saves unfinished, and is sent for review only when complete", async () => {
    const me = await seller.me();
    const { id, reference } = await listings.createListing(me, { ...basics({ title: "Seller's home" }), owner: { providerProfileId: sellerProfile } });
    await expect(listings.submitListing(me, id)).rejects.toMatchObject({ code: "VALIDATION", fields: { description: expect.any(String), bedrooms: expect.any(String), bathrooms: expect.any(String), photos: expect.any(String) } });
    await edit(seller, id, complete);
    await listings.addPhoto(me, id, photo);
    expect(await statusOf(id)).toBe("DRAFT");

    const twice = await Promise.allSettled([listings.submitListing(me, id), listings.submitListing(me, id)]);
    expect(twice.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(await statusOf(id)).toBe("PENDING_REVIEW");
    expect(await db.auditLog.count({ where: { recordId: id, action: "listing.submitted" } })).toBe(1);

    // Acceptance scenario 4: in the queue, but not public.
    await expect(getListing(null, reference)).rejects.toMatchObject(hidden);
    expect((await listPublished()).map((l) => l.reference)).not.toContain(reference);
    const only = (await listings.getListingForEdit(me, id)).photos[0]!;
    await expect(listings.removePhoto(me, id, only.id), "a pending listing stays complete").rejects.toMatchObject({ code: "VALIDATION" });
    expect((await listings.getListingForEdit(me, id)).photos).toHaveLength(1);
  });

  it("only important changes send a published listing back to review", async () => {
    const me = await seller.me();
    const { id } = await listings.createListing(me, { ...basics({ title: "Published home" }), owner: { providerProfileId: sellerProfile } });
    await listings.addPhoto(me, id, photo);
    await edit(seller, id, complete);
    const publish = () => db.property.update({ where: { id }, data: { status: "PUBLISHED", publishedAt: new Date() } });

    await publish();
    await edit(seller, id, { title: "Published home, updated", bedrooms: 4 });
    const photos = (await listings.getListingForEdit(me, id)).photos;
    await listings.arrangePhotos(me, id, { photos: photos.map((p) => ({ id: p.id, altText: "Front" })), coverId: photos[0]!.id });
    expect(await statusOf(id)).toBe("PUBLISHED");

    for (const change of [{ price: 1_400_000 }, { suburbId: otherSuburbId }, { privateAddress: "2 Test Street" }] as Partial<ListingInput>[]) {
      await publish();
      expect(await edit(seller, id, change)).toEqual({ status: "PENDING_REVIEW", returnedToReview: true });
      expect(await statusOf(id)).toBe("PENDING_REVIEW");
    }
    await publish();
    expect(await listings.addPhoto(me, id, photo)).toMatchObject({ returnedToReview: true });
    expect(await db.auditLog.count({ where: { recordId: id, action: "listing.returned_to_review" } })).toBe(4);
  });

  it("finished and suspended listings cannot be changed or submitted", async () => {
    const me = await seller.me();
    const { id } = await listings.createListing(me, { ...basics(), owner: { providerProfileId: sellerProfile } });
    for (const status of ["REJECTED", "SUSPENDED", "SOLD", "RENTED", "WITHDRAWN"] as const) {
      await db.property.update({ where: { id }, data: { status } });
      await expect(edit(seller, id, { title: "Changed title" })).rejects.toMatchObject({ code: "CONFLICT" });
      await expect(listings.submitListing(me, id)).rejects.toMatchObject({ code: "CONFLICT" });
    }
  });

  it("an expired listing can be corrected and sent for review, but never goes straight back to the public", async () => {
    const me = await A.agent.me();
    await edit(A.agent, listingA, complete);
    await db.property.update({ where: { id: listingA }, data: { status: "EXPIRED" } });
    expect(await edit(A.agent, listingA, { ...complete, price: 1_234_000 })).toMatchObject({ status: "EXPIRED" });
    expect(await listings.submitListing(me, listingA)).toEqual({ status: "PENDING_REVIEW" });
    await db.property.update({ where: { id: listingA }, data: { status: "CHANGES_REQUESTED" } });
  });

  it("the provider sees the moderator's reason and can send the listing again", async () => {
    await edit(A.agent, listingA, complete);
    await db.property.update({ where: { id: listingA }, data: { status: "CHANGES_REQUESTED" } });
    await db.listingDecision.create({ data: { propertyId: listingA, moderatorId: B.owner.id, decision: "CHANGES_REQUESTED", reason: "Please correct the title." } });
    const me = await A.agent.me();
    expect((await listings.getListingForEdit(me, listingA)).decision?.reason).toBe("Please correct the title.");
    expect((await listManaged(me, A.id)).find((l) => l.id === listingA)?.reason).toBe("Please correct the title.");
    expect((await getOutstandingSteps(me)).map((s) => s.href)).toContain("/provide/listings");
    expect(await listings.submitListing(me, listingA)).toEqual({ status: "PENDING_REVIEW" });
  });

  it("an expired certificate blocks new submissions", async () => {
    const me = await B.agent.me();
    const { id } = await listings.createListing(me, { ...basics(), owner: { agencyId: B.id } });
    await edit(B.agent, id, complete);
    await listings.addPhoto(me, id, photo);
    const expired = { certificateExpiry: new Date("2020-01-01") }, current = { certificateExpiry: new Date("2099-01-01") };
    await db.agency.update({ where: { id: B.id }, data: expired });
    await expect(listings.submitListing(me, id)).rejects.toThrow(/agency's Fidelity Fund Certificate has expired/);
    await db.agency.update({ where: { id: B.id }, data: current });
    await db.agencyMembership.updateMany({ where: { userId: B.agent.id }, data: expired });
    await expect(listings.submitListing(me, id)).rejects.toThrow(/agent's Fidelity Fund Certificate has expired/);
    await db.agencyMembership.updateMany({ where: { userId: B.agent.id }, data: current });
    expect(await listings.submitListing(me, id)).toEqual({ status: "PENDING_REVIEW" });
  });

  it("the browser cannot set a status, owner or publishing date", async () => {
    const values = await valuesOf(A.owner, listingA);
    expect(listingSchema.safeParse(values).success).toBe(true);
    for (const extra of [{ status: "PUBLISHED" }, { publishedAt: "2026-01-01" }, { agencyId: B.id }]) expect(listingSchema.safeParse({ ...values, ...extra }).success).toBe(false);
    expect(newListingSchema.safeParse({ ...basics(), owner: { agencyId: A.id, providerProfileId: sellerProfile } }).success).toBe(false);
    for (const videoUrl of ["javascript:alert(1)", "http://example.com/v"]) expect(listingSchema.safeParse({ ...values, videoUrl }).success).toBe(false);
  });
});
