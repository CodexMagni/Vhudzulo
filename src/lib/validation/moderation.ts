import { z } from "zod";

export const DECISIONS = ["APPROVED", "CHANGES_REQUESTED", "REJECTED", "SUSPENDED", "RESTORED"] as const;
export const OUTCOMES = ["SOLD", "RENTED", "WITHDRAWN"] as const;

export const decisionSchema = z.object({
  decision: z.enum(DECISIONS),
  reason: z.string().trim().min(5, "Give a reason of at least 5 characters.").max(1000, "Use 1000 characters or fewer."),
  /** The version the moderator read. An edit since then means they must look again. */
  basedOn: z.iso.datetime(),
}).strict();
export type DecisionInput = z.infer<typeof decisionSchema>;

export const closeSchema = z.object({ outcome: z.enum(OUTCOMES) }).strict();
