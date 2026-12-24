/** Reports about community content, moderators' actions and appeals (COM-4). */
import type { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import type { ModerationActionType, ReportStatus } from "@/generated/prisma/enums";
import { APPEALABLE, reportActions, type ContentType } from "@/lib/community";
import type { appealSchema, reportActionSchema, reportSchema } from "@/lib/validation/community";
import { db } from "@/server/db";
import { conflict, forbidden, notFound, signedOut } from "@/server/errors";
import { notify } from "@/server/jobs/notify";
import { canActOnReport, reportQueues, type MaybeActor } from "@/server/policies";
import { writeAudit } from "./audit";
import { limitSending } from "./contact";
import { findContent, lockContent, lockPerson, target } from "./content";

const PAGE = 24;
const WAITING: ReportStatus[] = ["OPEN", "ESCALATED"];

type Pointers = { reviewId: string | null; discussionId: string | null; commentId: string | null };
const pointsAt = (r: Pointers): [ContentType, string] =>
  r.reviewId ? ["review", r.reviewId] : r.discussionId ? ["discussion", r.discussionId] : ["comment", r.commentId!];

export async function reportContent(actor: MaybeActor, { type, id, reason, details }: z.infer<typeof reportSchema>) {
  if (!actor) throw signedOut();
  const reporterId = actor.userId;
  return db.$transaction(async (tx) => {
    await lockPerson(tx, reporterId);
    const content = await findContent(tx, type, id);
    if (!content?.visible) throw notFound();
    if (content.authorId === reporterId) throw forbidden("This is your own post.");
    const open = await tx.contentReport.findFirst({ where: { reporterId, ...target(type, id), appealOfId: null, status: { in: WAITING } }, select: { id: true } });
    if (open) return open;
    await limitSending((since) => tx.contentReport.count({ where: { reporterId, createdAt: { gt: since } } }));
    return tx.contentReport.create({ data: { reporterId, ...target(type, id), reason, details }, select: { id: true } });
  });
}

const history = { actions: { orderBy: { createdAt: "desc" }, select: { action: true, reason: true, createdAt: true, moderator: { select: { name: true } } } } } satisfies Prisma.ContentReportSelect;

export async function getReportQueue(actor: MaybeActor, { status, page = 1 }: { status?: "OPEN" | "ESCALATED"; page?: number } = {}) {
  const queues = reportQueues(actor);
  const queue = status && queues.includes(status) ? status : queues[0];
  if (!queue) throw notFound();
  const where = { status: queue };
  const [total, rows] = await Promise.all([
    db.contentReport.count({ where }),
    db.contentReport.findMany({
      where, orderBy: [{ createdAt: "asc" }, { id: "asc" }], skip: (page - 1) * PAGE, take: PAGE,
      select: { id: true, reason: true, details: true, status: true, createdAt: true, reviewId: true, discussionId: true, commentId: true, appealOf: { select: { action: true, reason: true, moderatorId: true } }, ...history },
    }),
  ]);
  const reports = await Promise.all(rows.map(async (r) => {
    const content = (await findContent(db, ...pointsAt(r)))!;
    const { name } = await db.user.findUniqueOrThrow({ where: { id: content.authorId }, select: { name: true } });
    const allowed = canActOnReport(actor, { status: r.status, authorId: content.authorId, appealedModeratorId: r.appealOf?.moderatorId ?? null });
    return {
      id: r.id, reason: r.reason, details: r.details, createdAt: r.createdAt, history: r.actions,
      appealOf: r.appealOf && { action: r.appealOf.action, reason: r.appealOf.reason },
      content: { type: content.type, text: content.text, author: name, about: content.about, status: content.status, locked: content.locked, href: content.visible ? content.href : null },
      allowed, options: allowed ? reportActions({ status: r.status, isAppeal: r.appealOf !== null, type: content.type, contentStatus: content.status, locked: content.type === "discussion" && content.locked }) : [],
    };
  }));
  return { queue, queues, total, pages: Math.max(1, Math.ceil(total / PAGE)), reports };
}

const NEWS: Partial<Record<ModerationActionType, string>> = {
  WARN: "A moderator has sent you a warning about something you posted.",
  HIDE: "A moderator has hidden something you posted.",
  REMOVE: "A moderator has removed something you posted.",
  LOCK: "A moderator has locked a discussion you started.",
  RESTORE: "Your appeal succeeded, and the moderator's decision has been undone.",
};

export async function actOnReport(actor: MaybeActor, id: string, { action, reason }: z.infer<typeof reportActionSchema>) {
  if (!actor || reportQueues(actor).length === 0) throw notFound();
  const { authorId, isAppeal } = await db.$transaction(async (tx) => {
    const found = await tx.contentReport.findUnique({ where: { id }, select: { reviewId: true, discussionId: true, commentId: true } });
    if (!found) throw notFound();
    const [type, contentId] = pointsAt(found);
    // Two moderators may open different reports about the same post, so the post itself is what gets locked.
    await lockContent(tx, type, contentId);
    const report = await tx.contentReport.findUniqueOrThrow({ where: { id }, include: { appealOf: true } });
    const content = (await findContent(tx, type, contentId))!;
    if (!WAITING.includes(report.status)) throw conflict("This report has already been handled. Reload the page.");
    if (!canActOnReport(actor, { status: report.status, authorId: content.authorId, appealedModeratorId: report.appealOf?.moderatorId ?? null })) {
      throw forbidden(content.authorId === actor.userId ? "You wrote this, so another moderator must decide."
        : report.appealOf?.moderatorId === actor.userId ? "You made the first decision, so another moderator must decide this appeal."
          : report.status === "ESCALATED" ? "This report was passed to an administrator." : "Only a community moderator can decide this.");
    }
    const options = reportActions({ status: report.status, isAppeal: report.appealOf !== null, type, contentStatus: content.status, locked: type === "discussion" && content.locked });
    if (!options.includes(action)) throw conflict("That is not possible for this post any more. Reload the page.");

    const undo = action === "RESTORE" && report.appealOf!.action;
    if (action === "LOCK" || undo === "LOCK") await tx.discussion.update({ where: { id: contentId }, data: { locked: action === "LOCK" } });
    else if (action === "HIDE" || action === "REMOVE" || undo) {
      const data = { status: action === "HIDE" ? "HIDDEN" as const : action === "REMOVE" ? "REMOVED" as const : "VISIBLE" as const };
      if (type === "review") await tx.review.update({ where: { id: contentId }, data });
      else if (type === "discussion") await tx.discussion.update({ where: { id: contentId }, data });
      else await tx.comment.update({ where: { id: contentId }, data });
    }

    // One decision answers every waiting report about the same post. An appeal is always decided on its own.
    const answered = report.appealOf ? [report] : await tx.contentReport.findMany({ where: { ...target(type, contentId), status: report.status, appealOfId: null }, select: { id: true } });
    const status: ReportStatus = action === "ESCALATE" ? "ESCALATED" : action === "NO_ACTION" ? "DISMISSED" : "ACTIONED";
    await tx.contentReport.updateMany({ where: { id: { in: answered.map((r) => r.id) } }, data: { status } });
    await tx.moderationAction.createMany({ data: answered.map((r) => ({ reportId: r.id, moderatorId: actor.userId, action, reason })) });
    await writeAudit(tx, { actorId: actor.userId, action: `community.${report.appealOf ? "appeal_" : ""}${action.toLowerCase()}`, recordType: type[0]!.toUpperCase() + type.slice(1), recordId: contentId, details: { reports: answered.length } });
    return { authorId: content.authorId, isAppeal: report.appealOf !== null };
  });
  const intro = NEWS[action] ?? (isAppeal ? "Another moderator looked at your appeal and kept the first decision." : null);
  if (intro) {
    await notify(authorId, { subject: "About something you posted on Vhudzulo", intro: `${intro} The reason is on your posts page${APPEALABLE.includes(action) ? ", where you can also appeal" : ""}.`, label: "See your posts", path: "/dashboard/posts" });
  }
  return { status: action };
}

/** The author's own posts, with the latest decision about each. */
export async function listOwnPosts(actor: MaybeActor) {
  if (!actor) throw signedOut();
  const where = { authorId: actor.userId };
  const recent = { where, orderBy: { createdAt: "desc" as const }, take: 60, select: { id: true, createdAt: true } };
  const [reviews, discussions, comments] = await Promise.all([db.review.findMany(recent), db.discussion.findMany(recent), db.comment.findMany(recent)]);
  const all = [...reviews.map((r) => ({ ...r, type: "review" as const })), ...discussions.map((d) => ({ ...d, type: "discussion" as const })), ...comments.map((c) => ({ ...c, type: "comment" as const }))]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, 60);
  return Promise.all(all.map(async ({ type, id, createdAt }) => {
    const content = (await findContent(db, type, id))!;
    const last = await latestDecision(db, type, id);
    return {
      type, id, createdAt, text: content.text, about: content.about, status: content.status, locked: type === "discussion" && content.locked, href: content.visible ? content.href : null,
      decision: last && { id: last.id, action: last.action, reason: last.reason, createdAt: last.createdAt, appealed: last.appeal !== null || last.report.appealOfId !== null, mayAppeal: mayAppeal(last) },
    };
  }));
}
export type OwnPost = Awaited<ReturnType<typeof listOwnPosts>>[number];

const latestDecision = (tx: Prisma.TransactionClient, type: ContentType, id: string) => tx.moderationAction.findFirst({
  where: { report: target(type, id), OR: [{ action: { notIn: ["NO_ACTION", "ESCALATE"] } }, { report: { appealOfId: { not: null } } }] },
  orderBy: [{ createdAt: "desc" }, { id: "asc" }],
  select: { id: true, action: true, reason: true, createdAt: true, appeal: { select: { id: true } }, report: { select: { appealOfId: true } } },
});
const mayAppeal = (d: NonNullable<Awaited<ReturnType<typeof latestDecision>>>) => APPEALABLE.includes(d.action) && d.appeal === null;

export async function appealDecision(actor: MaybeActor, actionId: string, { text }: z.infer<typeof appealSchema>) {
  if (!actor) throw signedOut();
  return db.$transaction(async (tx) => {
    const action = await tx.moderationAction.findUnique({ where: { id: actionId }, select: { report: { select: { reviewId: true, discussionId: true, commentId: true } } } });
    if (!action) throw notFound();
    const [type, contentId] = pointsAt(action.report);
    await lockContent(tx, type, contentId);
    const content = await findContent(tx, type, contentId);
    if (content?.authorId !== actor.userId) throw notFound();
    const last = await latestDecision(tx, type, contentId);
    if (last?.id !== actionId || !mayAppeal(last)) throw conflict("This decision cannot be appealed, or you have already appealed it.");
    return tx.contentReport.create({ data: { reporterId: actor.userId, ...target(type, contentId), reason: "OTHER", details: text, appealOfId: actionId }, select: { id: true } });
  });
}
