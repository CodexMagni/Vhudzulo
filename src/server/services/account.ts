import type { z } from "zod";
import type { ProfileInput, welcomeSchema } from "@/lib/validation/account";
import { OPEN_VIEWINGS } from "@/lib/viewings";
import { db } from "@/server/db";
import { remember } from "@/server/remember";
import { AppError, signedOut } from "@/server/errors";
import { canUseDashboard, type MaybeActor } from "@/server/policies";

const profileFields = {
  id: true, name: true, email: true, image: true, phone: true,
  wantsToSearch: true, wantsToAdvertise: true, marketingEmails: true, twoFactorEnabled: true, lookingFor: true, lookingInId: true,
} as const;

export async function getOwnProfile(actor: MaybeActor) {
  if (!canUseDashboard(actor)) throw signedOut();
  return db.user.findUniqueOrThrow({ where: { id: actor.userId }, select: profileFields });
}

/** Takes no user ID, so there is no way to aim it at somebody else. */
export async function updateOwnProfile(actor: MaybeActor, input: ProfileInput) {
  if (!canUseDashboard(actor)) throw signedOut();
  return db.user.update({
    where: { id: actor.userId },
    data: { ...input, phone: input.phone || null },
    select: profileFields,
  });
}

export const listProvinces = remember(() => db.province.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }));

/** Saves the form a home seeker fills in after signing up. */
export async function completeWelcome(actor: MaybeActor, { phone, lookingFor, lookingInId }: z.infer<typeof welcomeSchema>) {
  if (!canUseDashboard(actor)) throw signedOut();
  if (lookingInId && !(await db.province.count({ where: { id: lookingInId } }))) throw new AppError("VALIDATION", "Choose a province from the list.");
  await db.user.update({ where: { id: actor.userId }, data: { phone: phone || null, lookingFor, lookingInId, wantsToSearch: true, welcomedAt: new Date() } });
  return { done: true };
}

/** The numbers on the dashboard. */
export async function countOwnActivity(actor: MaybeActor) {
  if (!canUseDashboard(actor)) throw signedOut();
  const { userId } = actor;
  const [favourites, enquiries, viewings] = await Promise.all([
    db.favourite.count({ where: { userId } }),
    db.enquiry.count({ where: { seekerId: userId } }),
    db.viewing.count({ where: { seekerId: userId, status: { in: OPEN_VIEWINGS } } }),
  ]);
  return { favourites, enquiries, viewings };
}
