import { z } from "zod";

const DAY = 86_400_000;
const message = z.string().trim().min(10, "Write at least 10 characters.").max(2000, "Use 2000 characters or fewer.");

/** The form makes one key per request, so sending it twice creates one record. */
const requestKey = z.uuid();

/** "2027-01-06T14:30" from a date field, always meant as South African time, which has no daylight saving. */
const futureTime = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Choose a date and time.")
  .transform((s) => new Date(`${s}:00+02:00`))
  .pipe(z.date("Choose a date and time."))
  .refine((d) => d.getTime() > Date.now(), "Choose a time in the future.")
  .refine((d) => d.getTime() < Date.now() + 90 * DAY, "Choose a time in the next 90 days.");

const note = z.string().trim().max(500, "Use 500 characters or fewer.");

export const enquirySchema = z.object({ message, requestKey }).strict();
export const replySchema = z.object({ message: z.string().trim().min(1, "Write a reply.").max(2000, "Use 2000 characters or fewer.") }).strict();
export const viewingSchema = z.object({ preferredTime: futureTime, note, requestKey }).strict();
export const viewingChangeSchema = z.union([
  z.object({ action: z.literal("reschedule"), time: futureTime, note }).strict(),
  z.object({ action: z.enum(["confirm", "decline", "cancel", "complete", "no_show", "attended"]), note }).strict(),
]);
