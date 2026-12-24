/** What a moderator can do with a report. The server decides; pages use it to show the right choices. */
import type { ContentStatus, ModerationActionType, ReportStatus } from "@/generated/prisma/enums";

export const CONTENT_TYPES = ["review", "discussion", "comment"] as const;
export type ContentType = (typeof CONTENT_TYPES)[number];

/** Where a comment can be written. */
export type CommentPlace = "property" | "review" | "discussion";

/** Decisions an author can appeal. Each can be undone. */
export const APPEALABLE: ModerationActionType[] = ["HIDE", "REMOVE", "LOCK"];

export function reportActions(r: { status: ReportStatus; isAppeal: boolean; type: ContentType; contentStatus: ContentStatus; locked: boolean }): ModerationActionType[] {
  if (r.status !== "OPEN" && r.status !== "ESCALATED") return [];
  if (r.isAppeal) return ["RESTORE", "NO_ACTION"];
  return [
    "NO_ACTION", "WARN",
    ...(r.contentStatus === "VISIBLE" ? ["HIDE" as const] : []),
    ...(r.contentStatus !== "REMOVED" ? ["REMOVE" as const] : []),
    ...(r.type === "discussion" && !r.locked ? ["LOCK" as const] : []),
    ...(r.status === "OPEN" ? ["ESCALATE" as const] : []),
  ];
}

/** Community posts show a first name and an initial, never the full name. */
export function publicName(name: string) {
  const [first = "", ...rest] = name.trim().split(/\s+/);
  const last = rest.at(-1);
  return last ? `${first} ${last.charAt(0).toUpperCase()}.` : first;
}
