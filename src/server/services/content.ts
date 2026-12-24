/** Finds a review, discussion or comment, and says whether the public can see it. */
import { Prisma, type Property } from "@/generated/prisma/client";
import type { ContentStatus } from "@/generated/prisma/enums";
import type { CommentPlace, ContentType } from "@/lib/community";
import type { Tx } from "@/server/db";
import { conflict, tooMany } from "@/server/errors";
import { isPublic, type ListingFacts } from "@/server/policies";
import { parseReference, reference } from "./properties";

const DAY = 86_400_000;
const LIMITS = { established: 10, newAccount: 3 };

export type Content = {
  type: ContentType; id: string; authorId: string; text: string; status: ContentStatus; locked: boolean;
  /** Visible, and so is everything it belongs to. */
  visible: boolean;
  about: string; href: string; suburbId: string | null; listing: (ListingFacts & { id: string }) | null;
};

/** The column that points at this kind of content. */
export const target = (type: ContentType, id: string): { reviewId?: string; discussionId?: string; commentId?: string } => ({ [`${type}Id`]: id });

const onReview = { include: { property: true } } satisfies Prisma.ReviewDefaultArgs;
const onDiscussion = { include: { suburb: true } } satisfies Prisma.DiscussionDefaultArgs;
export const withPlace = { review: onReview, discussion: onDiscussion, property: true } satisfies Prisma.CommentInclude;

export function fromReview(r: Prisma.ReviewGetPayload<typeof onReview>): Content {
  return { type: "review", id: r.id, authorId: r.authorId, text: r.text, status: r.status, locked: false, visible: r.status === "VISIBLE" && isPublic(r.property), about: r.property.title, href: `/property/VHU-${r.property.number}#reviews`, suburbId: null, listing: r.property };
}
export function fromDiscussion(d: Prisma.DiscussionGetPayload<typeof onDiscussion>): Content {
  return { type: "discussion", id: d.id, authorId: d.authorId, text: `${d.title}\n\n${d.text}`, status: d.status, locked: d.locked, visible: d.status === "VISIBLE", about: d.suburb.name, href: `/areas/${d.suburb.slug}/${d.id}`, suburbId: d.suburbId, listing: null };
}
const fromProperty = (p: Property) => ({ locked: false, visible: isPublic(p), about: p.title, href: `/property/${reference(p.number)}#comments`, suburbId: null, listing: p });
export function fromComment(c: Prisma.CommentGetPayload<{ include: typeof withPlace }>): Content {
  const place = c.review ? fromReview(c.review) : c.discussion ? fromDiscussion(c.discussion) : fromProperty(c.property!);
  return { ...place, type: "comment", id: c.id, authorId: c.authorId, text: c.text, status: c.status, visible: c.status === "VISIBLE" && place.visible };
}

export async function findContent(tx: Tx, type: ContentType, id: string): Promise<Content | null> {
  if (type === "review") { const r = await tx.review.findUnique({ where: { id }, ...onReview }); return r && fromReview(r); }
  if (type === "discussion") { const d = await tx.discussion.findUnique({ where: { id }, ...onDiscussion }); return d && fromDiscussion(d); }
  const c = await tx.comment.findUnique({ where: { id }, include: withPlace });
  return c && fromComment(c);
}

/** Where a new comment goes. Properties are found by their public reference. */
export async function findPlace(tx: Tx, on: CommentPlace, id: string) {
  if (on !== "property") { const content = await findContent(tx, on, id); return content && { ...content, where: target(on, id) }; }
  const number = parseReference(id);
  const p = number === null ? null : await tx.property.findUnique({ where: { number } });
  return p && { ...fromProperty(p), where: { propertyId: p.id } };
}

const TABLE = { review: Prisma.raw(`"Review"`), discussion: Prisma.raw(`"Discussion"`), comment: Prisma.raw(`"Comment"`) };
export const lockContent = (tx: Tx, type: ContentType, id: string) => tx.$queryRaw`SELECT 1 FROM ${TABLE[type]} WHERE "id" = ${id}::uuid FOR UPDATE`;

/** Makes two requests from one person wait for each other, so a double click or a limit cannot be raced. */
export const lockPerson = (tx: Tx, userId: string) => tx.$queryRaw`SELECT 1 FROM "User" WHERE "id" = ${userId}::uuid FOR UPDATE`;

/** Call after lockPerson. New accounts may post less, which makes throwaway accounts less useful. */
export async function limitPosts(tx: Tx, authorId: string) {
  const where = { authorId, createdAt: { gt: new Date(Date.now() - DAY / 24) } };
  const { createdAt } = await tx.user.findUniqueOrThrow({ where: { id: authorId }, select: { createdAt: true } });
  const sent = await tx.review.count({ where }) + await tx.discussion.count({ where }) + await tx.comment.count({ where });
  if (sent >= (Date.now() - createdAt.getTime() < DAY ? LIMITS.newAccount : LIMITS.established)) throw tooMany();
}

/** The record this request already made, if it was sent before. */
export function sameRequest(earlier: { id: string; authorId: string } | null, authorId: string) {
  if (earlier && earlier.authorId !== authorId) throw conflict("Reload the page and send it again.");
  return earlier && { id: earlier.id };
}
