import { describe, expect, it } from "vitest";
import { publicName, reportActions } from "@/lib/community";
import { commentSchema, reportActionSchema, reviewSchema } from "@/lib/validation/community";

const key = "3f2b8c1e-7d5a-4a86-9a53-0f1f6d1c2b3a";

it("community posts never show a full name", () => {
  expect(["Lindiwe Dube", "Pieter van Wyk", "Sipho", "  Aisha   patel "].map(publicName)).toEqual(["Lindiwe D.", "Pieter W.", "Sipho", "Aisha P."]);
});

describe("what a moderator can choose", () => {
  const report = { status: "OPEN", isAppeal: false, type: "comment", contentStatus: "VISIBLE", locked: false } as const;
  it.each([
    [report, ["NO_ACTION", "WARN", "HIDE", "REMOVE", "ESCALATE"]],
    [{ ...report, type: "discussion" as const }, ["NO_ACTION", "WARN", "HIDE", "REMOVE", "LOCK", "ESCALATE"]],
    [{ ...report, type: "discussion" as const, locked: true }, ["NO_ACTION", "WARN", "HIDE", "REMOVE", "ESCALATE"]],
    [{ ...report, contentStatus: "HIDDEN" as const }, ["NO_ACTION", "WARN", "REMOVE", "ESCALATE"]],
    [{ ...report, status: "ESCALATED" as const, contentStatus: "REMOVED" as const }, ["NO_ACTION", "WARN"]],
    [{ ...report, isAppeal: true }, ["RESTORE", "NO_ACTION"]],
    [{ ...report, status: "ACTIONED" as const }, []],
    [{ ...report, status: "DISMISSED" as const }, []],
  ])("%j", (r, options) => expect(reportActions(r)).toEqual(options));
});

it("posts need a rating from 1 to 5, real words and nothing extra", () => {
  const review = { rating: 4, text: "Bright rooms and a quiet street.", requestKey: key };
  expect(reviewSchema.safeParse(review).success).toBe(true);
  for (const bad of [{ rating: 0 }, { rating: 6 }, { rating: 3.5 }, { text: "Nice" }, { trustLabel: "VERIFIED_VIEWING" }]) expect(reviewSchema.safeParse({ ...review, ...bad }).success, JSON.stringify(bad)).toBe(false);
  expect(commentSchema.safeParse({ on: "review", id: key, parentId: null, text: "Thanks", requestKey: key, providerResponse: true }).success).toBe(false);
  expect(reportActionSchema.safeParse({ action: "REMOVE", reason: "no" }).success).toBe(false);
});
