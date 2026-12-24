/** Enquiries and replies (ENQ-1). */
import type { z } from "zod";
import type { enquirySchema, replySchema } from "@/lib/validation/contact";
import type { Side } from "@/lib/viewings";
import { db } from "@/server/db";
import { conflict, notFound, signedOut } from "@/server/errors";
import { notify } from "@/server/jobs/notify";
import type { MaybeActor } from "@/server/policies";
import { about, limitSending, mine, openContact, PAGE, sideOf, summary } from "./contact";
import { isDuplicate } from "./providers";

/** A retry with the same key gets the first enquiry back, and nobody is emailed again. */
async function findRepeat(userId: string, requestKey: string) {
  const earlier = await db.enquiry.findUnique({ where: { requestKey }, select: { id: true, seekerId: true } });
  if (earlier && earlier.seekerId !== userId) throw conflict("Reload the page and send your enquiry again.");
  return earlier && { id: earlier.id };
}

export async function sendEnquiry(actor: MaybeActor, ref: string, { message, requestKey }: z.infer<typeof enquirySchema>) {
  if (!actor) throw signedOut();
  const repeat = await findRepeat(actor.userId, requestKey);
  if (repeat) return repeat;
  try {
    const { id, providerId, title } = await db.$transaction(async (tx) => {
      const { seeker, listing, providerId } = await openContact(tx, actor, ref);
      await limitSending((since) => tx.enquiry.count({ where: { seekerId: seeker.userId, createdAt: { gt: since } } }));
      const { id } = await tx.enquiry.create({ data: { propertyId: listing.id, seekerId: seeker.userId, responsibleProviderId: providerId, message, requestKey }, select: { id: true } });
      return { id, providerId, title: listing.title };
    });
    await notify(providerId, { subject: `New enquiry about ${title}`, intro: `${actor.name} sent an enquiry about “${title}”.`, label: "Read and reply", path: `/provide/enquiries/${id}` });
    return { id };
  } catch (error) {
    const other = isDuplicate(error) && await findRepeat(actor.userId, requestKey);
    if (other) return other;
    throw error;
  }
}

export async function replyToEnquiry(actor: MaybeActor, id: string, { message }: z.infer<typeof replySchema>) {
  if (!actor) throw signedOut();
  const { reply, side, enquiry } = await db.$transaction(async (tx) => {
    const enquiry = await tx.enquiry.findUnique({ where: { id }, include: { property: about } });
    const side = enquiry && sideOf(actor, { ...enquiry, listing: enquiry.property });
    if (!enquiry || !side) throw notFound();
    await limitSending((since) => tx.enquiryReply.count({ where: { authorId: actor.userId, sentAt: { gt: since } } }), 60);
    const reply = await tx.enquiryReply.create({ data: { enquiryId: id, authorId: actor.userId, message }, select: { id: true } });
    await tx.enquiry.update({ where: { id }, data: { status: side === "provider" ? "REPLIED" : "OPEN" } });
    return { reply, side, enquiry };
  });
  const { title } = enquiry.property;
  await notify(side === "provider" ? enquiry.seekerId : enquiry.responsibleProviderId, {
    subject: `New reply about ${title}`, intro: `${actor.name} replied to the enquiry about “${title}”.`, label: "Read the reply",
    path: `/${side === "provider" ? "dashboard" : "provide"}/enquiries/${id}`,
  });
  return reply;
}

export async function listEnquiries(actor: MaybeActor, side: Side, page = 1) {
  if (!actor) throw signedOut();
  const where = mine(actor, side);
  const [total, rows] = await Promise.all([
    db.enquiry.count({ where }),
    db.enquiry.findMany({
      where, orderBy: [{ createdAt: "desc" }, { id: "asc" }], skip: (page - 1) * PAGE, take: PAGE,
      include: { property: about, seeker: { select: { name: true } }, responsibleProvider: { select: { name: true } } },
    }),
  ]);
  return {
    pages: Math.max(1, Math.ceil(total / PAGE)),
    rows: rows.map((e) => ({ id: e.id, status: e.status, createdAt: e.createdAt, ...summary(e.property, side, { seeker: e.seeker.name, provider: e.responsibleProvider.name }) })),
  };
}

export async function getEnquiry(actor: MaybeActor, id: string) {
  if (!actor) throw signedOut();
  const e = await db.enquiry.findUnique({
    where: { id },
    include: {
      property: about, seeker: { select: { name: true } }, responsibleProvider: { select: { name: true } },
      replies: { orderBy: { sentAt: "asc" }, include: { author: { select: { name: true } } } },
    },
  });
  const side = e && sideOf(actor, { ...e, listing: e.property });
  if (!e || !side) throw notFound();
  return {
    id: e.id, side, status: e.status, ...summary(e.property, side, { seeker: e.seeker.name, provider: e.responsibleProvider.name }),
    messages: [
      { id: e.id, author: e.seeker.name, isSelf: e.seekerId === actor.userId, message: e.message, sentAt: e.createdAt },
      ...e.replies.map((r) => ({ id: r.id, author: r.author.name, isSelf: r.authorId === actor.userId, message: r.message, sentAt: r.sentAt })),
    ],
  };
}
