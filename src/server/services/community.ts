/** Property reviews, neighbourhood discussions, comments and helpful votes (COM-1 to COM-3). */
import type { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { publicName, type ContentType } from "@/lib/community";
import type { commentSchema, discussionSchema, reviewSchema } from "@/lib/validation/community";
import { db } from "@/server/db";
import { conflict, forbidden, notFound, signedOut } from "@/server/errors";
import { canManageListing, canReviewListing, isPublic, type MaybeActor } from "@/server/policies";
import { notify } from "@/server/jobs/notify";
import { responsiblePerson } from "./contact";
import { findContent, findPlace, limitPosts, lockPerson, sameRequest, target } from "./content";
import { listPublished, parseReference, PUBLIC } from "./properties";

const PAGE = 24;
const MAX_COMMENTS = 200;
const pagesOf = (total: number) => Math.max(1, Math.ceil(total / PAGE));

// ---------- Reading ----------

const author = { select: { name: true } } as const;
/** Counts everyone's votes, and loads this person's own vote to show whether they voted. */
const votes = (actor: MaybeActor) => ({
  _count: { select: { votes: true } },
  votes: { where: { userId: actor?.userId ?? "00000000-0000-0000-0000-000000000000" }, select: { id: true } },
}) as const;
const commentsFor = (actor: MaybeActor) => ({
  orderBy: [{ createdAt: "asc" }, { id: "asc" }], take: MAX_COMMENTS,
  select: { id: true, parentId: true, authorId: true, text: true, status: true, providerResponse: true, createdAt: true, author, ...votes(actor) },
}) satisfies Prisma.Review$commentsArgs;
type CommentRow = Prisma.CommentGetPayload<{ select: ReturnType<typeof commentsFor>["select"] }>;

const post = (actor: MaybeActor, row: { id: string; authorId: string; text: string; createdAt: Date; author: { name: string }; _count: { votes: number }; votes: unknown[] }) => ({
  id: row.id, author: publicName(row.author.name), text: row.text, createdAt: row.createdAt,
  helpful: row._count.votes, voted: row.votes.length > 0, isMine: row.authorId === actor?.userId,
});

/** A hidden comment leaves only a note, and only when people have answered it. Its words are never sent. */
type View = ReturnType<typeof post> & { providerResponse: boolean };
type ThreadItem = { id: string; comment: View | null; replies: View[] };
function threadOf(actor: MaybeActor, rows: CommentRow[]): ThreadItem[] {
  const visible = rows.filter((c) => c.status === "VISIBLE");
  const view = (c: CommentRow): View => ({ ...post(actor, c), providerResponse: c.providerResponse });
  return rows.filter((c) => c.parentId === null).flatMap((c): ThreadItem[] => {
    const replies = visible.filter((r) => r.parentId === c.id).map(view);
    if (c.status === "VISIBLE") return [{ id: c.id, comment: view(c), replies }];
    return replies.length ? [{ id: c.id, comment: null, replies }] : [];
  });
}
export type Thread = ReturnType<typeof threadOf>;

export async function getReviews(actor: MaybeActor, ref: string, page = 1) {
  const number = parseReference(ref);
  const listing = number === null ? null : await db.property.findUnique({ where: { number } });
  if (!listing || !isPublic(listing)) return null;
  const where = { propertyId: listing.id, status: "VISIBLE" as const };
  const [stats, rows, own] = await Promise.all([
    db.review.aggregate({ where, _count: true, _avg: { rating: true } }),
    db.review.findMany({
      where, orderBy: [{ createdAt: "desc" }, { id: "asc" }], skip: (page - 1) * PAGE, take: PAGE,
      select: { id: true, authorId: true, rating: true, text: true, trustLabel: true, createdAt: true, author, comments: commentsFor(actor), ...votes(actor) },
    }),
    actor ? db.review.count({ where: { propertyId: listing.id, authorId: actor.userId } }) : 0,
  ]);
  return {
    total: stats._count, pages: pagesOf(stats._count), average: stats._avg.rating,
    mayReview: own === 0 && canReviewListing(actor, listing), manages: canManageListing(actor, listing),
    reviews: rows.map((r) => ({ ...post(actor, r), rating: r.rating, verified: r.trustLabel === "VERIFIED_VIEWING", comments: threadOf(actor, r.comments) })),
  };
}

/** Questions and comments directly under a property. */
export async function getPropertyComments(actor: MaybeActor, ref: string) {
  const number = parseReference(ref);
  const listing = number === null ? null : await db.property.findUnique({ where: { number }, include: { comments: commentsFor(actor) } });
  if (!listing || !isPublic(listing)) return null;
  return { manages: canManageListing(actor, listing), comments: threadOf(actor, listing.comments) };
}

export async function listAreas() {
  const provinces = await db.province.findMany({
    orderBy: { name: "asc" },
    select: {
      name: true,
      cities: { orderBy: { name: "asc" }, select: { name: true, suburbs: { orderBy: { name: "asc" }, select: { name: true, slug: true, _count: { select: { discussions: { where: { status: "VISIBLE" } }, properties: { where: PUBLIC } } } } } } },
    },
  });
  return provinces.map((p) => ({ name: p.name, cities: p.cities.map((c) => ({ name: c.name, suburbs: c.suburbs.map((s) => ({ name: s.name, slug: s.slug, homes: s._count.properties, discussions: s._count.discussions })) })) }));
}

export async function getArea(slug: string, page = 1) {
  const area = await db.suburb.findUnique({ where: { slug }, select: { id: true, name: true, slug: true, city: { select: { name: true, province: { select: { name: true } } } } } });
  if (!area) throw notFound();
  const where = { suburbId: area.id, status: "VISIBLE" as const };
  const [homes, total, rows] = await Promise.all([
    listPublished({ suburbId: area.id }),
    db.discussion.count({ where }),
    db.discussion.findMany({
      where, orderBy: [{ createdAt: "desc" }, { id: "asc" }], skip: (page - 1) * PAGE, take: PAGE,
      select: { id: true, title: true, locked: true, createdAt: true, author, _count: { select: { comments: { where: { status: "VISIBLE" } } } } },
    }),
  ]);
  return {
    name: area.name, slug: area.slug, city: area.city.name, province: area.city.province.name, homes, total, pages: pagesOf(total),
    discussions: rows.map((d) => ({ id: d.id, title: d.title, locked: d.locked, createdAt: d.createdAt, author: publicName(d.author.name), comments: d._count.comments })),
  };
}

export async function getDiscussion(actor: MaybeActor, slug: string, id: string) {
  const row = await db.discussion.findFirst({
    where: { id, status: "VISIBLE", suburb: { slug } },
    select: { id: true, authorId: true, title: true, text: true, locked: true, createdAt: true, author, suburb: { select: { name: true, slug: true } }, comments: commentsFor(actor), ...votes(actor) },
  });
  if (!row) throw notFound();
  return { ...post(actor, row), title: row.title, locked: row.locked, area: row.suburb, comments: threadOf(actor, row.comments) };
}

// ---------- Writing ----------

export async function createReview(actor: MaybeActor, ref: string, { rating, text, requestKey }: z.infer<typeof reviewSchema>) {
  if (!actor) throw signedOut();
  const { userId } = actor;
  const number = parseReference(ref);
  return db.$transaction(async (tx) => {
    await lockPerson(tx, userId);
    const repeat = sameRequest(await tx.review.findUnique({ where: { requestKey }, select: { id: true, authorId: true } }), userId);
    if (repeat) return repeat;
    const listing = number === null ? null : await tx.property.findUnique({ where: { number } });
    if (!listing || !isPublic(listing)) throw notFound();
    if (!canReviewListing(actor, listing)) throw forbidden("You are linked to this listing, so you cannot review it.");
    if (await tx.review.count({ where: { propertyId: listing.id, authorId: userId } })) throw conflict("You have already reviewed this property.");
    await limitPosts(tx, userId);
    const seen = await tx.viewing.count({ where: { propertyId: listing.id, seekerId: userId, status: "COMPLETED", seekerConfirmedAt: { not: null } } });
    return tx.review.create({ data: { propertyId: listing.id, authorId: userId, rating, text, requestKey, trustLabel: seen ? "VERIFIED_VIEWING" : "UNVERIFIED" }, select: { id: true } });
  });
}

export async function createDiscussion(actor: MaybeActor, slug: string, { title, text, requestKey }: z.infer<typeof discussionSchema>) {
  if (!actor) throw signedOut();
  const { userId } = actor;
  return db.$transaction(async (tx) => {
    await lockPerson(tx, userId);
    const repeat = sameRequest(await tx.discussion.findUnique({ where: { requestKey }, select: { id: true, authorId: true } }), userId);
    if (repeat) return repeat;
    const suburb = await tx.suburb.findUnique({ where: { slug }, select: { id: true } });
    if (!suburb) throw notFound();
    await limitPosts(tx, userId);
    return tx.discussion.create({ data: { suburbId: suburb.id, authorId: userId, title, text, requestKey }, select: { id: true } });
  });
}

export async function createComment(actor: MaybeActor, { on, id, parentId, text, requestKey }: z.infer<typeof commentSchema>) {
  if (!actor) throw signedOut();
  const { userId } = actor;
  const { created, tell } = await db.$transaction(async (tx) => {
    await lockPerson(tx, userId);
    const repeat = sameRequest(await tx.comment.findUnique({ where: { requestKey }, select: { id: true, authorId: true } }), userId);
    if (repeat) return { created: repeat, tell: null };
    const place = await findPlace(tx, on, id);
    if (!place?.visible) throw notFound();
    if (place.locked) throw conflict("A moderator has locked this discussion, so it takes no new comments.");
    if (parentId) {
      // Replies go one level deep, and always in the same conversation.
      const parent = await tx.comment.findFirst({ where: { id: parentId, ...place.where, parentId: null, status: "VISIBLE" }, select: { id: true } });
      if (!parent) throw notFound();
    }
    await limitPosts(tx, userId);
    const providerResponse = place.listing !== null && canManageListing(actor, place.listing);
    const created = await tx.comment.create({ data: { ...place.where, parentId, authorId: userId, text, requestKey, providerResponse }, select: { id: true } });
    const providerId = on === "property" && !providerResponse ? await responsiblePerson(tx, place.listing!) : null;
    return { created, tell: providerId && { providerId, title: place.about, path: place.href } };
  });
  if (tell) await notify(tell.providerId, { subject: `New comment on ${tell.title}`, intro: `Somebody commented on your listing “${tell.title}”. Everyone can see your answer.`, label: "Read the comment", path: tell.path });
  return created;
}

export async function setHelpful(actor: MaybeActor, type: ContentType, id: string, helpful: boolean) {
  if (!actor) throw signedOut();
  const vote = { userId: actor.userId, ...target(type, id) };
  if (helpful) {
    const content = await findContent(db, type, id);
    if (!content?.visible) throw notFound();
    if (content.authorId === actor.userId) throw forbidden("You cannot mark your own post as helpful.");
    await db.helpfulVote.createMany({ data: [vote], skipDuplicates: true });
  } else await db.helpfulVote.deleteMany({ where: vote });
  return { helpful };
}
