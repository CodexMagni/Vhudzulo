/** Day 3: review, search, favourites, enquiries and viewings. Numbers in brackets are acceptance scenarios. */
import { randomUUID } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readSearch } from "@/lib/validation/search";
import { loadActor } from "@/server/auth/actor";
import { db } from "@/server/db";
import type { Actor } from "@/server/policies";
import { changeMember } from "@/server/services/agencies";
import { getEnquiry, listEnquiries, replyToEnquiry, sendEnquiry } from "@/server/services/enquiries";
import { getSaved, listFavourites, removeFavourite, saveFavourite } from "@/server/services/favourites";
import { closeListing, getListingForEdit, submitListing, updateListing } from "@/server/services/listings";
import { decideListing, getReview, getReviewQueue } from "@/server/services/moderation";
import { getListing } from "@/server/services/properties";
import { getOutstandingSteps } from "@/server/services/providers";
import { searchListings } from "@/server/services/search";
import { changeViewing, listViewings, requestViewing } from "@/server/services/viewings";

const hidden = { code: "NOT_FOUND" }, refused = { code: "FORBIDDEN" }, conflict = { code: "CONFLICT" };
const run = randomUUID().slice(0, 8);
type Person = { id: string; email: string; me: () => Promise<Actor> };

async function person(name: string, staff = false): Promise<Person> {
  const { id, email } = await db.user.create({ data: { name, email: `${name.toLowerCase()}-m-${run}@vhudzulo.test`, emailVerified: true, twoFactorEnabled: staff, staffRoles: staff ? { create: { role: "LISTING_MODERATOR" } } : undefined } });
  return { id, email, me: async () => (await loadActor(id))! };
}
async function mailTo(p: Person) {
  const files = (await readdir(".local/mail-test").catch(() => [])).filter((f) => f.endsWith(`-${p.email}.json`)).sort();
  return Promise.all(files.map(async (f) => JSON.parse(await readFile(`.local/mail-test/${f}`, "utf8")) as { subject: string; url: string; text: string }));
}
async function agency(name: string, owner: Person, agent: Person) {
  const current = { certificateNumber: "T-1", certificateExpiry: new Date("2099-01-01") };
  return (await db.agency.create({ data: { name, slug: `${name.toLowerCase()}-${run}`, ...current, memberships: { create: [{ userId: owner.id, role: "OWNER" }, { userId: agent.id, role: "AGENT", ...current }] } } })).id;
}
async function listing(data: object, status: "PUBLISHED" | "PENDING_REVIEW" = "PUBLISHED") {
  const now = Date.now();
  const row = await db.property.create({
    data: {
      title: "Quiet family place", description: "A complete and honest description for the marketplace tests.", category: "SALE", type: "HOUSE", price: 1_000_000, bedrooms: 3, bathrooms: 2, parking: 1,
      suburbId: suburb.id, createdById: landlord.id, status, media: { create: { fileKey: "demo/villa-dusk.webp", isCover: true } },
      ...(status === "PUBLISHED" && { publishedAt: new Date(now), expiresAt: new Date(now + 60 * 86_400_000) }), ...data,
    } as Parameters<typeof db.property.create>[0]["data"],
  });
  return { id: row.id, ref: `VHU-${row.number}` };
}
const statusOf = async (id: string) => (await db.property.findUniqueOrThrow({ where: { id } })).status;
const find = async (params: Record<string, string>) => searchListings(readSearch(params));
const titles = async (params: Record<string, string>) => (await find(params)).listings.map((l) => l.title);
const inDays = (days: number) => new Date(Date.now() + days * 86_400_000);
const enquiry = (requestKey = randomUUID()) => ({ message: "Is this home still available?", requestKey });
const viewing = (requestKey = randomUUID()) => ({ preferredTime: inDays(3), note: "After work suits me", requestKey });

let seeker: Person, stranger: Person, landlord: Person, moderator: Person, ownerA: Person, agentA: Person, ownerB: Person, agentB: Person;
let agencyA = "", profile = "", suburb: { id: string };

beforeAll(async () => {
  [seeker, stranger, landlord, moderator, ownerA, agentA, ownerB, agentB] = await Promise.all([person("Seeker"), person("Stranger"), person("Landlord"), person("Moderator", true), person("OwnerA"), person("AgentA"), person("OwnerB"), person("AgentB")]) as [Person, Person, Person, Person, Person, Person, Person, Person];
  suburb = await db.suburb.findFirstOrThrow({ where: { name: "Summerstrand" } });
  agencyA = await agency("Alpha", ownerA, agentA);
  await agency("Bravo", ownerB, agentB);
  profile = (await db.providerProfile.create({ data: { userId: landlord.id, type: "PRIVATE_SELLER", displayName: "Private L.", termsAcceptedAt: new Date() } })).id;
});
afterAll(() => db.$disconnect());

const byLandlord = () => ({ providerProfileId: profile, createdById: landlord.id });
const byAgentA = () => ({ agencyId: agencyA, assignedAgentId: agentA.id, createdById: agentA.id });
const basedOn = async (id: string) => (await db.property.findUniqueOrThrow({ where: { id } })).updatedAt.toISOString();
const decide = async (who: Person, id: string, decision: "APPROVED" | "REJECTED" | "CHANGES_REQUESTED" | "SUSPENDED" | "RESTORED") =>
  decideListing(await who.me(), id, { decision, reason: "Checked against the rules", basedOn: await basedOn(id) });

describe("review", () => {
  it("approval makes a pending listing public, records the decision and emails the provider (4, 5)", async () => {
    const { id, ref } = await listing({ ...byLandlord(), title: `Pendinghome ${run}` }, "PENDING_REVIEW");
    expect((await getReviewQueue(await moderator.me())).listings.map((l) => l.id)).toContain(id);
    expect(await titles({ q: "pendinghome" })).toEqual([]);
    await expect(getListing(null, ref)).rejects.toMatchObject(hidden);

    expect(await decide(moderator, id, "APPROVED")).toEqual({ status: "PUBLISHED" });
    expect(await titles({ q: "pendinghome" })).toHaveLength(1);
    const row = await db.property.findUniqueOrThrow({ where: { id }, include: { decisions: true } });
    expect(Math.round((row.expiresAt!.getTime() - row.publishedAt!.getTime()) / 86_400_000)).toBe(60);
    expect(row.decisions).toMatchObject([{ decision: "APPROVED", moderatorId: moderator.id, reason: "Checked against the rules" }]);
    expect(await db.auditLog.count({ where: { recordId: id, action: "listing.approved", actorId: moderator.id } })).toBe(1);
    expect((await mailTo(landlord)).at(-1)).toMatchObject({ subject: expect.stringContaining("listing review"), url: expect.stringContaining(`/provide/listings/${id}`) });
  });

  it("nobody approves their own or their agency's listing, even as a moderator (6)", async () => {
    const mine = await listing({ ...byLandlord() }, "PENDING_REVIEW");
    await expect(decide(landlord, mine.id, "APPROVED")).rejects.toMatchObject(refused);
    await expect(decide(seeker, mine.id, "APPROVED")).rejects.toMatchObject(hidden);
    const both = await person("Both", true);
    await db.agencyMembership.create({ data: { agencyId: agencyA, userId: both.id, role: "AGENT" } });
    const agencys = await listing(byAgentA(), "PENDING_REVIEW");
    await expect(decide(both, agencys.id, "APPROVED")).rejects.toMatchObject(refused);
    expect(await getReview(await both.me(), agencys.ref)).toMatchObject({ conflict: true, options: [] });
    expect([await statusOf(mine.id), await statusOf(agencys.id)]).toEqual(["PENDING_REVIEW", "PENDING_REVIEW"]);
    for (const who of [seeker, ownerA]) {
      await expect(getReviewQueue(await who.me())).rejects.toMatchObject(hidden);
      await expect(getReview(await who.me(), agencys.ref)).rejects.toMatchObject(hidden);
    }
  });

  it("follows only the allowed paths", async () => {
    const paths = { PENDING_REVIEW: ["APPROVED", "CHANGES_REQUESTED", "REJECTED"], PUBLISHED: ["SUSPENDED"], SUSPENDED: ["RESTORED"], DRAFT: [], SOLD: [], REJECTED: [] } as const;
    const { id } = await listing(byLandlord());
    for (const [status, allowed] of Object.entries(paths)) {
      for (const decision of ["APPROVED", "CHANGES_REQUESTED", "REJECTED", "SUSPENDED", "RESTORED"] as const) {
        await db.property.update({ where: { id }, data: { status: status as "DRAFT" } });
        if ((allowed as readonly string[]).includes(decision)) await decide(moderator, id, decision);
        else await expect(decide(moderator, id, decision), `${status} ${decision}`).rejects.toMatchObject(conflict);
      }
    }
  });

  it("a decision about an older version is refused, and two moderators cannot both decide", async () => {
    const { id } = await listing(byLandlord(), "PENDING_REVIEW");
    const read = await basedOn(id);
    const { values } = await getListingForEdit(await landlord.me(), id);
    await updateListing(await landlord.me(), id, { ...values, title: "Swapped after reading" });
    await expect(decideListing(await moderator.me(), id, { decision: "APPROVED", reason: "Looks fine", basedOn: read })).rejects.toMatchObject(conflict);
    const results = await Promise.allSettled([decide(moderator, id, "APPROVED"), decide(moderator, id, "REJECTED")]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await db.listingDecision.count({ where: { propertyId: id } })).toBe(1);
  });

  it("a price change hides the listing until it is approved again, without moving it to the top (14)", async () => {
    const { id, ref } = await listing({ ...byLandlord(), title: `Pricechange ${run}`, publishedAt: inDays(-10), expiresAt: inDays(50) });
    await saveFavourite(await seeker.me(), ref);
    const { values } = await getListingForEdit(await landlord.me(), id);
    await updateListing(await landlord.me(), id, { ...values, price: 900_000 });
    expect(await titles({ q: "pricechange" })).toEqual([]);
    expect((await listFavourites(await seeker.me())).rows[0]).toEqual({ available: false, reference: ref, suburb: "Summerstrand", city: "Gqeberha" });
    await decide(moderator, id, "APPROVED");
    const row = await db.property.findUniqueOrThrow({ where: { id } });
    expect(row.publishedAt!.getTime()).toBeLessThan(inDays(-9).getTime());
  });
});

describe("closing a listing", () => {
  it("sold, rented and withdrawn listings disappear and the action is recorded (15)", async () => {
    const sale = await listing({ ...byAgentA(), title: `Closing ${run}` });
    await expect(closeListing(await agentB.me(), sale.id, "SOLD")).rejects.toMatchObject(hidden);
    await expect(closeListing(await agentA.me(), sale.id, "RENTED")).rejects.toMatchObject({ code: "VALIDATION" });
    expect(await closeListing(await agentA.me(), sale.id, "SOLD")).toEqual({ status: "SOLD" });
    await expect(closeListing(await agentA.me(), sale.id, "WITHDRAWN")).rejects.toMatchObject(conflict);
    await expect(getListing(null, sale.ref)).rejects.toMatchObject(hidden);
    expect(await titles({ q: "closing" })).toEqual([]);
    expect(await db.auditLog.count({ where: { recordId: sale.id, action: "listing.sold", actorId: agentA.id } })).toBe(1);
    const rental = await listing({ ...byAgentA(), category: "RENT", rentalPeriod: "MONTH" });
    expect(await closeListing(await ownerA.me(), rental.id, "RENTED")).toEqual({ status: "RENTED" });
    const pending = await listing(byAgentA(), "PENDING_REVIEW");
    await expect(closeListing(await agentA.me(), pending.id, "WITHDRAWN")).rejects.toMatchObject(conflict);
    await expect(submitListing(await agentA.me(), sale.id)).rejects.toMatchObject(conflict);
  });
});

describe("search", () => {
  const word = `zebrawood${run.replace(/\d/g, "x")}`;
  beforeAll(async () => {
    const make = (title: string, extra: object) => listing({ ...byLandlord(), title, description: `A home with ${word} floors and enough words to be complete.`, ...extra });
    await make("Cheap flat", { type: "APARTMENT", price: 500_000, bedrooms: 1, bathrooms: 1, parking: 0, publishedAt: inDays(-3) });
    await make("Middle house", { price: 1_500_000, bedrooms: 3, bathrooms: 2.5, parking: 2, publishedAt: inDays(-1) });
    await make("Large villa", { type: "VILLA", price: 4_000_000, bedrooms: 5, bathrooms: 4, parking: 4, publishedAt: inDays(-2) });
    for (const status of ["DRAFT", "REJECTED", "SUSPENDED", "SOLD", "RENTED", "WITHDRAWN", "EXPIRED", "CHANGES_REQUESTED"]) await make(`Hidden ${status}`, { status });
  });
  it("finds only published listings, sorts them and filters them (1)", async () => {
    expect(await titles({ q: word })).toEqual(["Middle house", "Large villa", "Cheap flat"]);
    expect(await titles({ q: word, sort: "price-low" })).toEqual(["Cheap flat", "Middle house", "Large villa"]);
    expect(await titles({ q: word, sort: "price-high" })).toEqual(["Large villa", "Middle house", "Cheap flat"]);
    expect(await titles({ q: word, min: "600000", max: "1 500 000" })).toEqual(["Middle house"]);
    expect(await titles({ q: word, beds: "3", parking: "3" })).toEqual(["Large villa"]);
    expect(await titles({ q: word, baths: "3" })).toEqual(["Large villa"]);
    expect(await titles({ q: word, type: "APARTMENT" })).toEqual(["Cheap flat"]);
    expect(await titles({ q: word, category: "RENT" })).toEqual([]);
    expect(await titles({ q: `flat for sale in summerstrand ${word}` })).toEqual(["Cheap flat"]);
  });
  it("splits results into pages without repeating or losing any", async () => {
    const pages = await Promise.all(["1", "2", "3", "4"].map((page) => find({ q: word, size: "1", page })));
    expect(pages.map((p) => p.listings.map((l) => l.title))).toEqual([["Middle house"], ["Large villa"], ["Cheap flat"], []]);
    expect(pages[0]).toMatchObject({ total: 3, pages: 3 });
  });
  it.each([
    ["rosebank", "Skyline Apartment"], ["Rosbank", "Skyline Apartment"], ["umlanga", "Hilltop House"], ["Joburg", "Skyline Apartment"], ["Johanesburg", "Skyline Apartment"],
    ["tshwane cottage", "Jacaranda Cottage"], ["limpopo", "Garden Pavilion"], ["polokwane house borehole", null], ["vhu-10004", "Skyline Apartment"], ["constansia villa", "Sunbird Villa"], ["'; DROP TABLE x --", null], ["qqqqzzzz", null],
  ])("“%s” finds %s", async (q, title) => {
    const found = await titles({ q });
    if (title) expect(found).toContain(title);
    else expect(found).toEqual([]);
  });
  it("does not confuse words that only look a little alike", async () => {
    const place = await find({ q: "parking" });
    expect(place.listings.map((l) => l.city)).not.toContain("Tzaneen");
    expect((await find({ q: "% for sale" })).total, "only filler words means no word filter").toBe((await find({})).total);
  });
  it("returns no internal IDs or private details", async () => {
    expect(JSON.stringify(await find({}))).not.toMatch(/Example Street|@vhudzulo|createdById|[0-9a-f]{8}-[0-9a-f]{4}/);
  });
});

describe("favourites", () => {
  it("are saved once, only for public listings, and can always be removed", async () => {
    const me = await stranger.me();
    const home = await listing(byLandlord()), draft = await listing(byLandlord(), "PENDING_REVIEW");
    await Promise.all([saveFavourite(me, home.ref), saveFavourite(me, home.ref)]);
    expect((await listFavourites(me)).rows).toMatchObject([{ available: true, card: { reference: home.ref } }]);
    expect([...(await getSaved(me, [home.ref, draft.ref]))]).toEqual([home.ref]);
    expect((await getSaved(await seeker.me(), [home.ref])).size).toBe(0);
    await expect(saveFavourite(me, draft.ref)).rejects.toMatchObject(hidden);
    await expect(saveFavourite(null, home.ref)).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
    await db.property.update({ where: { id: home.id }, data: { status: "SOLD" } });
    await removeFavourite(me, home.ref);
    expect((await listFavourites(me)).rows).toEqual([]);
  });
});

describe("enquiries", () => {
  it("reach the assigned agent, who can reply, with emails both ways (11)", async () => {
    const { ref } = await listing({ ...byAgentA(), title: "Enquiry home" });
    const { id } = await sendEnquiry(await seeker.me(), ref, enquiry());
    const mail = (await mailTo(agentA)).at(-1)!;
    expect(mail).toMatchObject({ subject: "New enquiry about Enquiry home", url: expect.stringContaining(`/provide/enquiries/${id}`) });
    expect(mail.text, "no contact details or private message in the email").not.toMatch(new RegExp(`${seeker.email}|still available`));
    expect((await getOutstandingSteps(await agentA.me())).map((s) => s.href)).toContain("/provide/enquiries");

    await replyToEnquiry(await agentA.me(), id, { message: "Yes, it is." });
    expect((await mailTo(seeker)).at(-1)).toMatchObject({ subject: "New reply about Enquiry home", url: expect.stringContaining(`/dashboard/enquiries/${id}`) });
    const thread = await getEnquiry(await seeker.me(), id);
    expect(thread).toMatchObject({ side: "seeker", status: "REPLIED", with: "AgentA, Alpha" });
    expect(thread.messages.map((m) => [m.isSelf, m.message])).toEqual([[true, "Is this home still available?"], [false, "Yes, it is."]]);
    expect(JSON.stringify(thread)).not.toContain("@vhudzulo");
    await replyToEnquiry(await seeker.me(), id, { message: "Thank you" });
    expect((await listEnquiries(await ownerA.me(), "provider")).rows.find((e) => e.id === id)?.status).toBe("OPEN");
  });

  it("the same enquiry sent twice, even at the same moment, is one enquiry and one email (12)", async () => {
    const { id: propertyId, ref } = await listing({ ...byLandlord(), title: "Retry home" });
    const me = await seeker.me(), once = enquiry();
    const [a, b] = await Promise.all([sendEnquiry(me, ref, once), sendEnquiry(me, ref, once)]);
    expect(await sendEnquiry(me, ref, once)).toEqual(a);
    expect(b).toEqual(a);
    expect(await db.enquiry.count({ where: { propertyId } })).toBe(1);
    expect((await mailTo(landlord)).filter((m) => m.subject.includes("Retry home"))).toHaveLength(1);
    await expect(sendEnquiry(await stranger.me(), ref, once), "another person's key reveals nothing").rejects.toMatchObject(conflict);
  });

  it("other people get 'not found', including the other agency and staff (8, 13)", async () => {
    const { ref } = await listing(byAgentA());
    const { id } = await sendEnquiry(await seeker.me(), ref, enquiry());
    for (const who of [stranger, landlord, ownerB, agentB, moderator]) {
      const me = await who.me();
      await expect(getEnquiry(me, id)).rejects.toMatchObject(hidden);
      await expect(replyToEnquiry(me, id, { message: "Hello" })).rejects.toMatchObject(hidden);
      expect((await listEnquiries(me, "provider")).rows.map((e) => e.id)).not.toContain(id);
      expect((await listEnquiries(me, "seeker")).rows.map((e) => e.id)).not.toContain(id);
    }
    await expect(getEnquiry(null, id)).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
  });

  it("are refused for your own listing, for hidden listings and when sending too many", async () => {
    const home = await listing(byAgentA());
    for (const who of [agentA, ownerA]) await expect(sendEnquiry(await who.me(), home.ref, enquiry())).rejects.toMatchObject(refused);
    await expect(sendEnquiry(await seeker.me(), (await listing(byAgentA(), "PENDING_REVIEW")).ref, enquiry())).rejects.toMatchObject(hidden);
    const busy = await person("Busy");
    for (let i = 0; i < 10; i++) await sendEnquiry(await busy.me(), home.ref, enquiry());
    await expect(sendEnquiry(await busy.me(), home.ref, enquiry())).rejects.toMatchObject({ code: "TOO_MANY", status: 429 });
  });

  it("go to the agency's owner when the listing has no active agent", async () => {
    for (const assignedAgentId of [null, stranger.id]) {
      const { ref } = await listing({ ...byAgentA(), assignedAgentId });
      const { id } = await sendEnquiry(await landlord.me(), ref, enquiry());
      expect((await db.enquiry.findUniqueOrThrow({ where: { id } })).responsibleProviderId).toBe(ownerA.id);
    }
  });

  it("a removed agent loses enquiries and viewings at once, and the new agent has them (9)", async () => {
    const leaver = await person("Leaver");
    const membership = await db.agencyMembership.create({ data: { agencyId: agencyA, userId: leaver.id, role: "AGENT" } });
    const { ref } = await listing({ ...byAgentA(), assignedAgentId: leaver.id, createdById: leaver.id });
    const e = await sendEnquiry(await stranger.me(), ref, enquiry()), v = await requestViewing(await stranger.me(), ref, viewing());
    expect((await getEnquiry(await leaver.me(), e.id)).side).toBe("provider");
    await changeMember(await ownerA.me(), agencyA, membership.id, { deactivate: true, reassignToUserId: agentA.id });
    await expect(getEnquiry(await leaver.me(), e.id)).rejects.toMatchObject(hidden);
    await expect(changeViewing(await leaver.me(), v.id, { action: "confirm", note: "" })).rejects.toMatchObject(hidden);
    expect((await getEnquiry(await agentA.me(), e.id)).side).toBe("provider");
    expect(await changeViewing(await agentA.me(), v.id, { action: "confirm", note: "" })).toEqual({ status: "CONFIRMED" });
  });
});

describe("viewings", () => {
  it("are requested, moved, accepted and completed, with a history and emails", async () => {
    const { ref } = await listing({ ...byLandlord(), title: "Viewing home" });
    const s = await seeker.me(), p = await landlord.me();
    const { id } = await requestViewing(s, ref, viewing());
    expect((await mailTo(landlord)).at(-1)).toMatchObject({ subject: "Viewing request for Viewing home", url: expect.stringContaining("/provide/viewings") });
    await expect(changeViewing(s, id, { action: "confirm", note: "" }), "a seeker cannot confirm their own request").rejects.toMatchObject(conflict);

    const time = inDays(5);
    await changeViewing(p, id, { action: "reschedule", time, note: "Saturday is better" });
    expect((await listViewings(s, "seeker")).rows.find((v) => v.id === id)).toMatchObject({ status: "RESCHEDULED", time, note: { text: "Saturday is better", isSelf: false }, actions: ["confirm", "cancel"] });
    await expect(changeViewing(p, id, { action: "confirm", note: "" }), "nor the provider their own suggestion").rejects.toMatchObject(conflict);
    await changeViewing(s, id, { action: "confirm", note: "" });
    expect((await mailTo(landlord)).at(-1)!.text).toContain("confirmed for");
    await expect(changeViewing(p, id, { action: "complete", note: "" }), "not before it happens").rejects.toMatchObject(conflict);
    await db.viewing.update({ where: { id }, data: { confirmedTime: inDays(-1) } });
    expect(await changeViewing(p, id, { action: "complete", note: "" })).toEqual({ status: "COMPLETED" });
    const events = await db.viewingEvent.findMany({ where: { viewingId: id }, orderBy: { createdAt: "asc" } });
    expect(events.map((e) => [e.oldStatus, e.newStatus, e.actorId === s.userId])).toEqual([[null, "REQUESTED", true], ["REQUESTED", "RESCHEDULED", false], ["RESCHEDULED", "CONFIRMED", true], ["CONFIRMED", "COMPLETED", false]]);
  });

  it("a double click creates one, and so do two different requests for the same home", async () => {
    const { id: propertyId, ref } = await listing(byLandlord());
    const me = await stranger.me(), once = viewing();
    const [a, b] = await Promise.all([requestViewing(me, ref, once), requestViewing(me, ref, once)]);
    expect(a).toEqual(b);
    await expect(requestViewing(me, ref, viewing())).rejects.toMatchObject(conflict);
    expect(await db.viewing.count({ where: { propertyId } })).toBe(1);
    await changeViewing(me, a.id, { action: "cancel", note: "" });
    expect((await requestViewing(me, ref, viewing())).id).not.toBe(a.id);
  });

  it("two answers at the same moment cannot both win", async () => {
    const { ref } = await listing(byLandlord());
    const { id } = await requestViewing(await stranger.me(), ref, viewing());
    const p = await landlord.me();
    const answers = await Promise.allSettled([changeViewing(p, id, { action: "confirm", note: "" }), changeViewing(p, id, { action: "decline", note: "" })]);
    // Confirm and then decline is not an allowed path, and nothing follows a decline.
    expect(answers.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await db.viewingEvent.count({ where: { viewingId: id } })).toBe(2);
  });

  it("other people get 'not found' (13)", async () => {
    const { ref } = await listing(byAgentA());
    const { id } = await requestViewing(await seeker.me(), ref, viewing());
    for (const who of [stranger, landlord, ownerB, agentB, moderator]) {
      const me = await who.me();
      for (const action of ["confirm", "cancel", "decline"] as const) await expect(changeViewing(me, id, { action, note: "" })).rejects.toMatchObject(hidden);
      for (const side of ["seeker", "provider"] as const) expect((await listViewings(me, side)).rows.map((v) => v.id)).not.toContain(id);
    }
    await expect(requestViewing(await agentA.me(), ref, viewing())).rejects.toMatchObject(refused);
  });
});
