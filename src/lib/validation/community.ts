import { z } from "zod";
import { ModerationActionType, ReportReason } from "@/generated/prisma/enums";
import { CONTENT_TYPES } from "@/lib/community";

const requestKey = z.uuid();
const words = (min: number, max: number, empty: string) => z.string().trim().min(min, empty).max(max, `Use ${max} characters or fewer.`);
export const reason = words(5, 1000, "Give a reason of at least 5 characters.");

export const reviewSchema = z.object({ rating: z.number("Choose a rating.").int().min(1, "Choose a rating.").max(5), text: words(20, 2000, "Write at least 20 characters."), requestKey }).strict();
export const discussionSchema = z.object({ title: words(8, 120, "Write a title of at least 8 characters."), text: words(20, 4000, "Write at least 20 characters."), requestKey }).strict();
const comment = { parentId: z.uuid().nullable(), text: words(2, 1000, "Write a comment."), requestKey };
export const commentSchema = z.discriminatedUnion("on", [
  z.object({ on: z.literal("property"), id: z.string().regex(/^VHU-\d{1,9}$/), ...comment }).strict(),
  z.object({ on: z.enum(["review", "discussion"]), id: z.uuid(), ...comment }).strict(),
]);
export const reportSchema = z.object({ type: z.enum(CONTENT_TYPES), id: z.uuid(), reason: z.enum(ReportReason, "Choose a reason."), details: z.string().trim().max(1000, "Use 1000 characters or fewer.") }).strict();
export const appealSchema = z.object({ text: words(10, 1000, "Say why in at least 10 characters.") }).strict();
export const reportActionSchema = z.object({ action: z.enum(ModerationActionType, "Choose what to do."), reason }).strict();
export const accountStatusSchema = z.object({ suspended: z.boolean(), reason }).strict();
