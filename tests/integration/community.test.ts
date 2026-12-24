/** Day 4: administration, listing expiry, reviews, discussions, reports and appeals. Numbers in brackets are acceptance scenarios. */
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readSearch } from "@/lib/validation/search";
import { loadActor } from "@/server/auth/actor";
import { db } from "@/server/db";
import { listAgencies, listAudit, setAgencyStatus, setUserStatus } from "@/server/services/admin";
import { createComment, createDiscussion, createReview, getArea, getDiscussion, getPropertyComments, getReviews, setHelpful } from "@/server/services/community";
import { completeWelcome } from "@/server/services/account";
import { getOutstandingSteps } from "@/server/services/providers";
import { getSimilar, getSuggested } from "@/server/services/suggestions";
import { sendEnquiry } from "@/server/services/enquiries";
import { expireListings } from "@/server/services/expiry";
import { listFavourites, saveFavourite } from "@/server/services/favourites";
import { getListingForEdit, submitListing } from "@/server/services/listings";
import { decideListing } from "@/server/services/moderation";
import { getListing } from "@/server/services/properties";
import { actOnReport, appealDecision, getReportQueue, listOwnPosts, reportContent } from "@/server/services/reports";
import { searchListings } from "@/server/services/search";
import { listUsers } from "@/server/services/staff";
import { changeViewing } from "@/server/services/viewings";
import { agency, mailTo, person, run, type Person } from "./helpers";

const hidden = { code: "NOT_FOUND" }, refused = { code: "FORBIDDEN" }, conflict = { code: "CONFLICT" }, signedOut = { code: "UNAUTHENTICATED" };
const DAY = 86_400_000;
const inDays = (n: number) => new Date(Date.now() + n * DAY);
let seeker: Person, neighbour: Person, landlord: Person, owner: Person, agent: Person, listingMod: Person, modA: Person, modB: Person, admin: Person, superAdmin: Person;
let agencyId = "", profileId = "", suburb: { id: string; slug: string };

beforeAll(async () => {
  [seeker, neighbour, landlord, owner, agent] = await Promise.all(["Vuyo Seeker", "Nia Neighbour", "Lebo Landlord", "Omar Owner", "Ann Agent"].map((n) => person(n))) as [Person, Person, Person, Person, Person];
  [listingMod, modA, modB, admin, superAdmin] = await Promise.all([person("Lister", "LISTING_MODERATOR"), person("ModA", "COMMUNITY_MODERATOR"), person("ModB", "COMMUNITY_MODERATOR"), person("Admin", "ADMIN"), person("Super", "SUPER_ADMIN")]);
  // Established accounts, so the lower limit for new accounts does not apply.
  await db.user.updateMany({ where: { email: { endsWith: `${run}@vhudzulo.test` } }, data: { createdAt: inDays(-30) } });
  agencyId = await agency("Community", owner, agent);
  profileId = (await db.providerProfile.create({ data: { userId: landlord.id, type: "PRIVATE_LANDLORD", displayName: "Lebo L.", termsAcceptedAt: new Date() } })).id;
  suburb = await db.suburb.findFirstOrThrow({ where: { name: "Hatfield" }, select: { id: true, slug: true } });
});
afterAll(() => db.$disconnect());

async function home(title: string, by: "agency" | "landlord", data: object = {}) {
  const owned = by === "agency" ? { agencyId, assignedAgentId: agent.id, createdById: agent.id } : { providerProfileId: profileId, createdById: landlord.id };
  const row = await db.property.create({
    data: {
      title: `${title} ${run}`, description: "A complete and honest description for the community tests.", category: "RENT", type: "HOUSE", price: 9_000, rentalPeriod: "MONTH", bedrooms: 2, bathrooms: 1,
      suburbId: suburb.id, status: "PUBLISHED", publishedAt: new Date(), expiresAt: inDays(60), media: { create: { fileKey: "demo/villa-dusk.webp", isCover: true } }, ...owned, ...data,
    } as Parameters<typeof db.property.create>[0]["data"],
  });
  return { id: row.id, ref: `VHU-${row.number}`, title: row.title };
}
const found = async (title: string) => (await searchListings(readSearch({ q: title.split(" ")[0]! }))).total;
const review = (extra: object = {}) => ({ rating: 4, text: "Bright rooms and a quiet street at night.", requestKey: randomUUID(), ...extra });
const topic = () => ({ title: `Is the water pressure good ${run}`, text: "I am thinking of moving here and would like to know.", requestKey: randomUUID() });
const comment = (on: "review" | "discussion", id: string, parentId: string | null = null, text = "It has been fine for us.") => ({ on, id, parentId, text, requestKey: randomUUID() });
const report = (type: "review" | "discussion" | "comment", id: string) => ({ type, id, reason: "ABUSE" as const, details: "" });
const reason = "Breaks the community rules";
const actions = (type: "review" | "discussion" | "comment", id: string) => db.moderationAction.findMany({ where: { report: { [`${type}Id`]: id } }, orderBy: { createdAt: "asc" } });

describe("suspending", () => {
  it("a person loses access at once, their homes leave the site, and restoring undoes it", async () => {
    const { ref, title } = await home("Landlordhome", "landlord");
    await saveFavourite(await seeker.me(), ref);
    await db.session.create({ data: { userId: landlord.id, token: randomUUID(), expiresAt: inDays(1) } });
    expect(await found(title)).toBe(1);

    await setUserStatus(await admin.me(), landlord.id, { suspended: true, reason });
    expect(await loadActor(landlord.id)).toBeNull();
    expect(await db.session.count({ where: { userId: landlord.id } })).toBe(0);
    expect(await found(title)).toBe(0);
    await expect(getListing(null, ref)).rejects.toMatchObject(hidden);
    await expect(getListing(await seeker.me(), ref)).rejects.toMatchObject(hidden);
    await expect(sendEnquiry(await seeker.me(), ref, { message: "Is it still available?", requestKey: randomUUID() })).rejects.toMatchObject(hidden);
    await expect(createReview(await seeker.me(), ref, review())).rejects.toMatchObject(hidden);
    expect(await getReviews(null, ref)).toBeNull();
    expect((await getArea(suburb.slug)).homes.map((h) => h.reference)).not.toContain(ref);
    expect((await listFavourites(await seeker.me())).rows[0]).toMatchObject({ available: false, reference: ref });
    expect((await mailTo(landlord)).at(-1)!.subject).toContain("suspended");
    await expect(setUserStatus(await admin.me(), landlord.id, { suspended: true, reason })).rejects.toMatchObject(conflict);

    await setUserStatus(await admin.me(), landlord.id, { suspended: false, reason });
    expect(await found(title)).toBe(1);
    expect((await landlord.me()).userId).toBe(landlord.id);
    expect(await db.auditLog.count({ where: { recordId: landlord.id, actorId: admin.id, action: { in: ["user.suspended", "user.restored"] } } })).toBe(2);
  });

  it("an agency's members lose its area and its homes leave the site", async () => {
    const { ref, title, id } = await home("Agencyhome", "agency");
    await setAgencyStatus(await admin.me(), agencyId, { suspended: true, reason });
    expect((await agent.me()).memberships).toEqual([]);
    await expect(getListingForEdit(await agent.me(), id)).rejects.toMatchObject(hidden);
    expect(await found(title)).toBe(0);
    await expect(getListing(null, ref)).rejects.toMatchObject(hidden);
    expect((await listAgencies(await admin.me(), { query: `Community` })).agencies.find((a) => a.id === agencyId)).toMatchObject({ status: "SUSPENDED", publicListings: 0 });
    await setAgencyStatus(await admin.me(), agencyId, { suspended: false, reason });
    expect(await found(title)).toBe(1);
    expect((await agent.me()).memberships).toHaveLength(1);
  });

  it("only administrators may, never on themselves, and only a super administrator on an administrator", async () => {
    const other = await person("Second Admin", "ADMIN");
    const change = { suspended: true, reason };
    for (const who of [seeker, owner, listingMod, modA]) {
      await expect(setUserStatus(await who.me(), neighbour.id, change)).rejects.toMatchObject(hidden);
      await expect(setAgencyStatus(await who.me(), agencyId, change)).rejects.toMatchObject(hidden);
      await expect(listAgencies(await who.me())).rejects.toMatchObject(hidden);
      await expect(listAudit(await who.me())).rejects.toMatchObject(hidden);
    }
    await expect(setUserStatus(await admin.me(), admin.id, change)).rejects.toMatchObject(refused);
    await expect(setUserStatus(await admin.me(), other.id, change)).rejects.toMatchObject(refused);
    await expect(setUserStatus(await admin.me(), superAdmin.id, change)).rejects.toMatchObject(refused);
    expect(await setUserStatus(await superAdmin.me(), other.id, change)).toEqual({ status: "SUSPENDED" });
  });
});

describe("audit records", () => {
  it("can be filtered, and staff looking at private data is recorded once per quarter of an hour", async () => {
    const me = await admin.me();
    for (let i = 0; i < 3; i++) await listUsers(me, { query: "vuyo" });
    await listUsers(me, { query: "nia" });
    const looked = await db.auditLog.findMany({ where: { actorId: admin.id, action: "access.users" } });
    expect(looked.map((l) => l.details)).toEqual([{ searched: "vuyo" }, { searched: "nia" }]);

    const { records } = await listAudit(me, { group: "user", query: landlord.id });
    expect(records.map((r) => r.action)).toEqual(["user.restored", "user.suspended"]);
    expect(records[0]).toMatchObject({ by: "Admin", details: [["reason", reason]] });
    expect((await listAudit(me, { query: landlord.id, to: inDays(-1) })).total).toBe(0);
    expect((await listAudit(me, { query: landlord.id, from: inDays(-1) })).total).toBe(2);
  });
  it("cannot be changed or deleted, and neither can moderators' actions", async () => {
    await expect(db.auditLog.deleteMany()).rejects.toThrow(/cannot be changed/);
    const d = await createDiscussion(await neighbour.me(), suburb.slug, topic());
    const r = await reportContent(await seeker.me(), report("discussion", d.id));
    await actOnReport(await modA.me(), r.id, { action: "NO_ACTION", reason });
    await expect(db.moderationAction.updateMany({ data: { reason: "changed" } })).rejects.toThrow(/cannot be changed/);
  });
});

describe("a listing's 60 days", () => {
  it("end by themselves, once, and the provider can renew through review", async () => {
    const ended = await home("Sixtydayhome", "agency", { publishedAt: inDays(-61), expiresAt: inDays(-1) });
    const running = await home("Runninghome", "agency");
    const counts = await Promise.all([expireListings(), expireListings()]);
    expect(Math.max(...counts), "only one of two runs changes it").toBeGreaterThanOrEqual(1);
    expect(await db.auditLog.count({ where: { recordId: ended.id, action: "listing.expired", actorId: null } })).toBe(1);
    expect((await mailTo(agent)).filter((m) => m.subject.includes(ended.title))).toHaveLength(1);
    expect(await db.property.findUnique({ where: { id: ended.id }, select: { status: true } })).toEqual({ status: "EXPIRED" });
    // Titles rather than a number, so a failure says which home was found.
    const names = async (q: string) => (await searchListings(readSearch({ q }))).listings.map((l) => l.title);
    expect([await names("Sixtydayhome"), await names("Runninghome")]).toEqual([[], [running.title]]);

    await submitListing(await agent.me(), ended.id);
    const basedOn = (await db.property.findUniqueOrThrow({ where: { id: ended.id } })).updatedAt.toISOString();
    await decideListing(await listingMod.me(), ended.id, { decision: "APPROVED", reason, basedOn });
    expect((await db.property.findUniqueOrThrow({ where: { id: ended.id } })).expiresAt!.getTime()).toBeGreaterThan(inDays(59).getTime());
    expect(await found(ended.title)).toBe(1);
  });
});

describe("reviews", () => {
  it("are labelled Verified viewing only when both sides confirmed the viewing", async () => {
    const { id: propertyId, ref } = await home("Reviewhome", "agency");
    const me = await seeker.me();
    const { id } = await createReview(me, ref, review());
    const label = async () => (await getReviews(null, ref))!.reviews.find((r) => r.id === id)!.verified;
    expect(await label()).toBe(false);
    const v = await db.viewing.create({ data: { propertyId, seekerId: seeker.id, responsibleProviderId: agent.id, preferredTime: inDays(-1), confirmedTime: inDays(-1), status: "CONFIRMED", requestKey: randomUUID() } });
    await expect(changeViewing(me, v.id, { action: "attended", note: "" }), "the seeker alone is not enough").rejects.toMatchObject(conflict);
    await changeViewing(await agent.me(), v.id, { action: "complete", note: "" });
    expect(await label(), "nor is the provider alone").toBe(false);
    await expect(changeViewing(await agent.me(), v.id, { action: "attended", note: "" })).rejects.toMatchObject(conflict);
    await changeViewing(me, v.id, { action: "attended", note: "" });
    expect(await label()).toBe(true);
    await expect(changeViewing(me, v.id, { action: "attended", note: "" })).rejects.toMatchObject(conflict);
  });

  it("are one per person, never by people linked to the listing, and show no private details", async () => {
    const { ref } = await home("Onereview", "agency");
    const once = review();
    const [a, b] = await Promise.all([createReview(await neighbour.me(), ref, once), createReview(await neighbour.me(), ref, once)]);
    expect(a).toEqual(b);
    await expect(createReview(await neighbour.me(), ref, review())).rejects.toMatchObject(conflict);
    for (const who of [agent, owner]) await expect(createReview(await who.me(), ref, review())).rejects.toMatchObject(refused);
    await expect(createReview(null, ref, review())).rejects.toMatchObject(signedOut);
    await expect(createReview(await seeker.me(), ref, once), "another person's key").rejects.toMatchObject(conflict);
    const data = await getReviews(null, ref);
    expect(data).toMatchObject({ total: 1, average: 4, mayReview: false, reviews: [{ author: "Nia N.", verified: false }] });
    expect(JSON.stringify(data)).not.toMatch(new RegExp(`Neighbour|@vhudzulo|${neighbour.id}`));
  });

  it("label the provider's own response, and nobody else's", async () => {
    const { ref } = await home("Responsehome", "agency");
    const { id } = await createReview(await seeker.me(), ref, review());
    const answer = await createComment(await agent.me(), comment("review", id));
    await createComment(await neighbour.me(), comment("review", id, answer.id));
    const [thread] = (await getReviews(null, ref))!.reviews[0]!.comments;
    expect(thread).toMatchObject({ comment: { providerResponse: true, author: "Ann A." }, replies: [{ providerResponse: false }] });
  });
});

describe("comments under a property", () => {
  it("are public, label the provider, tell the provider, and can be moderated", async () => {
    const { ref } = await home("Commenthome", "landlord");
    const on = (parentId: string | null = null, text = "Is it close to a school?") => ({ on: "property" as const, id: ref, parentId, text, requestKey: randomUUID() });
    const before = (await mailTo(landlord)).length;
    const question = await createComment(await seeker.me(), on());
    const mail = await mailTo(landlord);
    expect(mail).toHaveLength(before + 1);
    expect(mail.at(-1)).toMatchObject({ url: expect.stringContaining(`/property/${ref}`) });
    expect(mail.at(-1)!.text).not.toContain("school");
    await createComment(await landlord.me(), on(question.id, "Yes, five minutes on foot."));
    expect(await mailTo(landlord), "no email about their own answer").toHaveLength(before + 1);
    expect(await getPropertyComments(null, ref)).toMatchObject({ manages: false, comments: [{ comment: { providerResponse: false }, replies: [{ providerResponse: true }] }] });

    await expect(createComment(null, on())).rejects.toMatchObject(signedOut);
    const other = await home("Otherhome", "landlord");
    await expect(createComment(await seeker.me(), { ...on(question.id), id: other.ref }), "no reply across properties").rejects.toMatchObject(hidden);
    const draft = await home("Drafthome", "landlord", { status: "DRAFT", publishedAt: null, expiresAt: null });
    await expect(createComment(await seeker.me(), { ...on(), id: draft.ref })).rejects.toMatchObject(hidden);
    expect(await getPropertyComments(null, draft.ref)).toBeNull();

    const r = await reportContent(await neighbour.me(), report("comment", question.id));
    expect((await getReportQueue(await modA.me())).reports.find((x) => x.id === r.id)!.content.href).toBe(`/property/${ref}#comments`);
    await actOnReport(await modA.me(), r.id, { action: "HIDE", reason });
    expect(JSON.stringify(await getPropertyComments(null, ref))).not.toContain("school");
  });
});

describe("after signing up", () => {
  it("a seeker's answers choose the homes they are shown, and other people's homes are suggested by place, type and price", async () => {
    const person1 = await person("Welcomed");
    await db.user.update({ where: { id: person1.id }, data: { welcomedAt: null } });
    expect((await getOutstandingSteps(await person1.me())).map((s) => s.href)).toContain("/welcome");
    expect(await getSuggested(await person1.me())).toEqual([]);
    const gauteng = await db.province.findUniqueOrThrow({ where: { name: "Gauteng" } });
    const limpopo = await db.province.findUniqueOrThrow({ where: { name: "Limpopo" } });
    const { ref } = await home("Suggestedhome", "landlord");
    await completeWelcome(await person1.me(), { phone: "", lookingFor: "RENT", lookingInId: gauteng.id });
    expect((await getOutstandingSteps(await person1.me())).map((s) => s.href)).not.toContain("/welcome");
    expect((await getSuggested(await person1.me())).map((h) => h.reference)).toContain(ref);
    await completeWelcome(await person1.me(), { phone: "", lookingFor: "RENT", lookingInId: limpopo.id });
    expect((await getSuggested(await person1.me())).map((h) => h.reference)).not.toContain(ref);
    await expect(completeWelcome(await person1.me(), { phone: "", lookingFor: null, lookingInId: randomUUID() })).rejects.toMatchObject({ code: "VALIDATION" });

    const similar = await getSimilar(ref);
    expect(similar.length).toBeGreaterThan(0);
    expect(similar.length).toBeLessThanOrEqual(4);
    expect(similar.map((h) => h.reference)).not.toContain(ref);
    expect(similar.every((h) => h.category === "RENT" && h.suburb === "Hatfield")).toBe(true);
  });
});

describe("discussions", () => {
  it("take comments and one level of replies, and count one helpful vote per person", async () => {
    const d = await createDiscussion(await neighbour.me(), suburb.slug, topic());
    const c = await createComment(await seeker.me(), comment("discussion", d.id));
    const reply = await createComment(await neighbour.me(), comment("discussion", d.id, c.id));
    await expect(createComment(await seeker.me(), comment("discussion", d.id, reply.id)), "no reply to a reply").rejects.toMatchObject(hidden);
    const other = await createDiscussion(await neighbour.me(), suburb.slug, topic());
    await expect(createComment(await seeker.me(), comment("discussion", other.id, c.id)), "no reply across discussions").rejects.toMatchObject(hidden);

    const me = await seeker.me();
    await Promise.all([setHelpful(me, "discussion", d.id, true), setHelpful(me, "discussion", d.id, true)]);
    expect(await getDiscussion(me, suburb.slug, d.id)).toMatchObject({ helpful: 1, voted: true, comments: [{ replies: [{ isMine: false }] }] });
    expect(await getDiscussion(null, suburb.slug, d.id)).toMatchObject({ helpful: 1, voted: false });
    await setHelpful(me, "discussion", d.id, false);
    expect((await getDiscussion(me, suburb.slug, d.id)).helpful).toBe(0);
    await expect(setHelpful(await neighbour.me(), "discussion", d.id, true)).rejects.toMatchObject(refused);
    await expect(createDiscussion(me, "nowhere", topic())).rejects.toMatchObject(hidden);
  });

  it("new accounts can post three times an hour", async () => {
    const fresh = await person("Fresh");
    for (let i = 0; i < 3; i++) await createDiscussion(await fresh.me(), suburb.slug, topic());
    await expect(createDiscussion(await fresh.me(), suburb.slug, topic())).rejects.toMatchObject({ code: "TOO_MANY" });
  });
});

describe("reports", () => {
  it("reach the community queue, and removing a comment hides its words, records it and tells the author (16, 17)", async () => {
    const d = await createDiscussion(await person("Topic").then((p) => p.me()), suburb.slug, topic());
    const words = `Rude words ${randomUUID()}`;
    const c = await createComment(await neighbour.me(), comment("discussion", d.id, null, words));
    await createComment(await seeker.me(), comment("discussion", d.id, c.id));
    const first = await reportContent(await seeker.me(), report("comment", c.id));
    expect(await reportContent(await seeker.me(), report("comment", c.id)), "a second report from the same person is the same one").toEqual(first);
    const second = await reportContent(await agent.me(), report("comment", c.id));
    expect((await getReportQueue(await modA.me(), { status: "OPEN" })).reports.find((r) => r.id === first.id)).toMatchObject({ allowed: true, content: { text: words, author: "Nia Neighbour" } });

    await actOnReport(await modA.me(), first.id, { action: "REMOVE", reason });
    const page = await getDiscussion(null, suburb.slug, d.id);
    expect(page.comments).toMatchObject([{ comment: null, replies: [{}] }]);
    expect(JSON.stringify(page)).not.toContain(words);
    expect((await actions("comment", c.id)).map((a) => [a.action, a.moderatorId, a.reason])).toEqual([["REMOVE", modA.id, reason], ["REMOVE", modA.id, reason]]);
    expect((await db.contentReport.findUniqueOrThrow({ where: { id: second.id } })).status, "one decision answers every report about it").toBe("ACTIONED");
    expect(await db.auditLog.count({ where: { recordId: c.id, action: "community.remove", actorId: modA.id } })).toBe(1);
    const mail = (await mailTo(neighbour)).at(-1)!;
    expect(mail).toMatchObject({ url: expect.stringContaining("/dashboard/posts") });
    expect(mail.text).not.toContain(words);
    await expect(actOnReport(await modB.me(), first.id, { action: "HIDE", reason })).rejects.toMatchObject(conflict);
    await expect(createComment(await seeker.me(), comment("discussion", d.id, c.id))).rejects.toMatchObject(hidden);
  });

  it("can be appealed once, and a different moderator decides", async () => {
    const d = await createDiscussion(await person("Appealer").then((p) => p.me()), suburb.slug, topic());
    const author = await db.discussion.findUniqueOrThrow({ where: { id: d.id } }).then((x) => loadActor(x.authorId));
    const r = await reportContent(await seeker.me(), report("discussion", d.id));
    await actOnReport(await modA.me(), r.id, { action: "HIDE", reason });
    await expect(getDiscussion(null, suburb.slug, d.id)).rejects.toMatchObject(hidden);
    await expect(getDiscussion(author, suburb.slug, d.id)).rejects.toMatchObject(hidden);
    const [post] = await listOwnPosts(author);
    expect(post).toMatchObject({ status: "HIDDEN", href: null, decision: { action: "HIDE", reason, mayAppeal: true } });

    const text = "I described what really happened.";
    await expect(appealDecision(await seeker.me(), post!.decision!.id, { text }), "only the author").rejects.toMatchObject(hidden);
    const appeal = await appealDecision(author, post!.decision!.id, { text });
    await expect(appealDecision(author, post!.decision!.id, { text })).rejects.toMatchObject(conflict);
    await expect(actOnReport(await modA.me(), appeal.id, { action: "RESTORE", reason })).rejects.toMatchObject(refused);
    await expect(actOnReport(await modB.me(), appeal.id, { action: "REMOVE", reason })).rejects.toMatchObject(conflict);
    await actOnReport(await modB.me(), appeal.id, { action: "RESTORE", reason });
    expect((await getDiscussion(null, suburb.slug, d.id)).id).toBe(d.id);
    expect((await listOwnPosts(author))[0]!.decision).toMatchObject({ action: "RESTORE", mayAppeal: false });
  });

  it("a locked discussion stays readable but takes no comments", async () => {
    const d = await createDiscussion(await person("Locked").then((p) => p.me()), suburb.slug, topic());
    const r = await reportContent(await seeker.me(), report("discussion", d.id));
    await actOnReport(await modA.me(), r.id, { action: "LOCK", reason });
    expect((await getDiscussion(null, suburb.slug, d.id)).locked).toBe(true);
    await expect(createComment(await agent.me(), comment("discussion", d.id))).rejects.toMatchObject(conflict);
  });

  it("two moderators cannot both decide, and escalated reports go to administrators", async () => {
    const d = await createDiscussion(await person("Escalated").then((p) => p.me()), suburb.slug, topic());
    const [r1, r2] = [await reportContent(await seeker.me(), report("discussion", d.id)), await reportContent(await agent.me(), report("discussion", d.id))];
    const both = await Promise.allSettled([actOnReport(await modA.me(), r1.id, { action: "ESCALATE", reason }), actOnReport(await modB.me(), r2.id, { action: "ESCALATE", reason })]);
    expect(both.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    await expect(actOnReport(await modA.me(), r1.id, { action: "HIDE", reason })).rejects.toMatchObject(refused);
    expect((await getReportQueue(await admin.me())).queue).toBe("ESCALATED");
    await actOnReport(await admin.me(), r1.id, { action: "WARN", reason });
    expect((await getDiscussion(null, suburb.slug, d.id)).id).toBe(d.id);
  });

  it("are closed to everyone else, and nobody decides about their own post", async () => {
    const mine = await createDiscussion(await modA.me(), suburb.slug, topic());
    const r = await reportContent(await seeker.me(), report("discussion", mine.id));
    await expect(actOnReport(await modA.me(), r.id, { action: "NO_ACTION", reason })).rejects.toMatchObject(refused);
    await expect(reportContent(await modA.me(), report("discussion", mine.id))).rejects.toMatchObject(refused);
    for (const who of [seeker, owner, listingMod]) {
      await expect(getReportQueue(await who.me())).rejects.toMatchObject(hidden);
      await expect(actOnReport(await who.me(), r.id, { action: "HIDE", reason })).rejects.toMatchObject(hidden);
    }
    await expect(reportContent(null, report("discussion", mine.id))).rejects.toMatchObject(signedOut);
  });
});
