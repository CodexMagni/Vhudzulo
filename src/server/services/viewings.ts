/** Viewing requests and answers (VIEW-1). The allowed steps are in src/lib/viewings.ts. */
import type { z } from "zod";
import { formatDateTime } from "@/lib/format";
import type { viewingChangeSchema, viewingSchema } from "@/lib/validation/contact";
import { OPEN_VIEWINGS, RESULT, viewingActions, type Side, type ViewingAction } from "@/lib/viewings";
import { db } from "@/server/db";
import { conflict, notFound, signedOut } from "@/server/errors";
import { notify } from "@/server/jobs/notify";
import type { MaybeActor } from "@/server/policies";
import { about, limitSending, mine, openContact, PAGE, sideOf, summary } from "./contact";

async function findRepeat(userId: string, requestKey: string) {
  const earlier = await db.viewing.findUnique({ where: { requestKey }, select: { id: true, seekerId: true } });
  if (earlier && earlier.seekerId !== userId) throw conflict("Reload the page and send your request again.");
  return earlier && { id: earlier.id };
}

export async function requestViewing(actor: MaybeActor, ref: string, { preferredTime, note, requestKey }: z.infer<typeof viewingSchema>) {
  if (!actor) throw signedOut();
  const repeat = await findRepeat(actor.userId, requestKey);
  if (repeat) return repeat;
  try {
    const { id, providerId, title } = await db.$transaction(async (tx) => {
      const { seeker, listing, providerId } = await openContact(tx, actor, ref);
      const { userId } = seeker;
      // Locking the person makes two requests sent together wait for each other.
      await tx.$queryRaw`SELECT 1 FROM "User" WHERE "id" = ${userId}::uuid FOR UPDATE`;
      if (await tx.viewing.count({ where: { requestKey } })) throw conflict("This request has already been sent.");
      await limitSending((since) => tx.viewing.count({ where: { seekerId: userId, createdAt: { gt: since } } }));
      const now = new Date();
      const open = await tx.viewing.count({
        where: { seekerId: userId, propertyId: listing.id, status: { in: OPEN_VIEWINGS }, OR: [{ confirmedTime: { gt: now } }, { confirmedTime: null, preferredTime: { gt: now } }] },
      });
      if (open) throw conflict("You already have a viewing request for this property. You can change it under Viewings.");
      const { id } = await tx.viewing.create({
        data: { propertyId: listing.id, seekerId: userId, responsibleProviderId: providerId, preferredTime, requestKey, events: { create: { actorId: userId, newStatus: "REQUESTED", note: note || null } } },
        select: { id: true },
      });
      return { id, providerId, title: listing.title };
    });
    await notify(providerId, {
      subject: `Viewing request for ${title}`, intro: `${actor.name} would like to view “${title}” on ${formatDateTime(preferredTime)}.`,
      label: "Answer the request", path: "/provide/viewings",
    });
    return { id };
  } catch (error) {
    // The other copy of a double click won the race: answer as if this one had.
    const other = await findRepeat(actor.userId, requestKey);
    if (other) return other;
    throw error;
  }
}

const NEWS: Record<ViewingAction, (title: string, time: string) => string> = {
  confirm: (title, time) => `The viewing of “${title}” is confirmed for ${time}.`,
  reschedule: (title, time) => `A new time has been suggested for the viewing of “${title}”: ${time}. Accept it or cancel the viewing.`,
  decline: (title) => `The viewing request for “${title}” was declined.`,
  cancel: (title, time) => `The viewing of “${title}” on ${time} was cancelled.`,
  complete: (title) => `The viewing of “${title}” was marked as completed. If you were there, please confirm it.`,
  attended: (title) => `The seeker confirmed that the viewing of “${title}” took place.`,
  no_show: (title) => `The viewing of “${title}” was marked as a no-show. If this is wrong, reply to the provider through your enquiry.`,
};

export async function changeViewing(actor: MaybeActor, id: string, change: z.infer<typeof viewingChangeSchema>) {
  if (!actor) throw signedOut();
  const { action, note } = change;
  const { viewing, side, status, time } = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 FROM "Viewing" WHERE "id" = ${id}::uuid FOR UPDATE`;
    const viewing = await tx.viewing.findUnique({ where: { id }, include: { property: about } });
    const side = viewing && sideOf(actor, { ...viewing, listing: viewing.property });
    if (!viewing || !side) throw notFound();
    const agreed = viewing.confirmedTime ?? viewing.preferredTime;
    if (!viewingActions(viewing.status, side, agreed <= new Date(), viewing.seekerConfirmedAt !== null).includes(action)) throw conflict("The viewing has changed, so this is no longer possible. Reload the page.");
    const status = RESULT[action];
    const time = change.action === "reschedule" ? change.time : agreed;
    await tx.viewing.update({ where: { id }, data: { status, ...((action === "confirm" || action === "reschedule") && { confirmedTime: time }), ...(action === "attended" && { seekerConfirmedAt: new Date() }) } });
    // Both sides now agree, so a review written earlier gets the label too.
    if (action === "attended") await tx.review.updateMany({ where: { propertyId: viewing.propertyId, authorId: actor.userId }, data: { trustLabel: "VERIFIED_VIEWING" } });
    await tx.viewingEvent.create({ data: { viewingId: id, actorId: actor.userId, oldStatus: viewing.status, newStatus: status, note: note || null } });
    return { viewing, side, status, time };
  });
  await notify(side === "provider" ? viewing.seekerId : viewing.responsibleProviderId, {
    subject: `Viewing of ${viewing.property.title}`, intro: NEWS[action](viewing.property.title, formatDateTime(time)),
    label: "See your viewings", path: side === "provider" ? "/dashboard/viewings" : "/provide/viewings",
  });
  return { status };
}

export async function listViewings(actor: MaybeActor, side: Side, page = 1) {
  if (!actor) throw signedOut();
  const where = mine(actor, side);
  const [total, rows] = await Promise.all([
    db.viewing.count({ where }),
    db.viewing.findMany({
      where, orderBy: [{ createdAt: "desc" }, { id: "asc" }], skip: (page - 1) * PAGE, take: PAGE,
      include: {
        property: about, seeker: { select: { name: true } }, responsibleProvider: { select: { name: true } },
        events: { orderBy: { createdAt: "desc" }, take: 1, select: { note: true, actorId: true } },
      },
    }),
  ]);
  return {
    pages: Math.max(1, Math.ceil(total / PAGE)),
    rows: rows.map((v) => {
      const time = v.confirmedTime ?? v.preferredTime;
      const last = v.events[0];
      return {
        id: v.id, status: v.status, time, note: last?.note ? { text: last.note, isSelf: last.actorId === actor.userId } : null,
        actions: viewingActions(v.status, side, time <= new Date(), v.seekerConfirmedAt !== null),
        ...summary(v.property, side, { seeker: v.seeker.name, provider: v.responsibleProvider.name }),
      };
    }),
  };
}
export type ViewingRow = Awaited<ReturnType<typeof listViewings>>["rows"][number];
