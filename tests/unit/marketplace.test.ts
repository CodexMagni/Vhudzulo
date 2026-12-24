import { describe, expect, it } from "vitest";
import type { ViewingStatus } from "@/generated/prisma/enums";
import { formatDateTime } from "@/lib/format";
import { enquirySchema, viewingChangeSchema, viewingSchema } from "@/lib/validation/contact";
import { readSearch, searchHref } from "@/lib/validation/search";
import { viewingActions, type ViewingAction } from "@/lib/viewings";

describe("search address", () => {
  it("survives a round trip, so a search can be shared", () => {
    const href = "/search?q=rosebank+flat&category=RENT&type=APARTMENT&min=5000&max=15000&beds=2&baths=1&parking=1&sort=price-low&page=2";
    const again = searchHref(readSearch(Object.fromEntries(new URL(href, "http://x").searchParams)));
    expect(Object.fromEntries(new URL(again, "http://x").searchParams)).toEqual(Object.fromEntries(new URL(href, "http://x").searchParams));
    expect(searchHref(readSearch({}))).toBe("/search");
  });
  it("ignores values that make no sense", () => {
    expect(readSearch({ q: "  ", category: "CASTLE", type: "x", min: "-5", max: "cheap", beds: "", baths: "99", sort: "random", page: "-3", size: "5000" }))
      .toEqual({ sort: "newest", page: 1, size: 24 });
  });
  it("reads prices the way people type them, and swaps a range that is back to front", () => {
    expect(readSearch({ min: "R 2 500 000", max: "1,000,000" })).toMatchObject({ min: 1_000_000, max: 2_500_000 });
    expect(readSearch({ q: ["first", "second"] }).q).toBe("first");
  });
});

describe("viewing steps", () => {
  const rows: [ViewingStatus, ViewingAction[], ViewingAction[], ViewingAction[], ViewingAction[]][] = [
    // status, seeker before, provider before, seeker after the time, provider after the time
    ["REQUESTED", ["cancel"], ["confirm", "reschedule", "decline"], ["cancel"], ["reschedule", "decline"]],
    ["RESCHEDULED", ["confirm", "cancel"], ["reschedule", "cancel"], ["cancel"], ["reschedule", "cancel"]],
    ["CONFIRMED", ["cancel"], ["reschedule", "cancel"], [], ["complete", "no_show"]],
    ...(["DECLINED", "CANCELLED", "COMPLETED", "NO_SHOW"] as const).map((s) => [s, [], [], [], []] as [ViewingStatus, [], [], [], []]),
  ];
  it.each(rows)("%s", (status, seeker, provider, seekerAfter, providerAfter) => {
    expect(viewingActions(status, "seeker", false)).toEqual(seeker);
    expect(viewingActions(status, "provider", false)).toEqual(provider);
    expect(viewingActions(status, "seeker", true)).toEqual(seekerAfter);
    expect(viewingActions(status, "provider", true)).toEqual(providerAfter);
    expect(viewingActions(status, "seeker", true, false)).toEqual(status === "COMPLETED" ? ["attended"] : seekerAfter);
  });
});

describe("contact forms", () => {
  const requestKey = "3f2b8c1e-7d5a-4a86-9a53-0f1f6d1c2b3a";
  const local = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 16);
  it("reads viewing times as South African time", () => {
    const day = local(3).slice(0, 10);
    const { preferredTime } = viewingSchema.parse({ preferredTime: `${day}T14:30`, note: "", requestKey });
    expect(preferredTime.toISOString()).toBe(`${day}T12:30:00.000Z`);
    expect(formatDateTime(preferredTime)).toContain("14:30");
  });
  it("refuses past, distant and impossible times", () => {
    for (const preferredTime of [local(-1), local(120), "2027-13-45T10:00", "", "tomorrow"]) expect(viewingSchema.safeParse({ preferredTime, note: "", requestKey }).success, preferredTime).toBe(false);
    expect(viewingChangeSchema.safeParse({ action: "reschedule", note: "" }).success).toBe(false);
  });
  it("needs a message and a request key, and accepts nothing extra", () => {
    const good = { message: "Is this home still available?", requestKey };
    expect(enquirySchema.safeParse(good).success).toBe(true);
    for (const bad of [{ ...good, message: "Hi" }, { message: good.message }, { ...good, seekerId: requestKey }]) expect(enquirySchema.safeParse(bad).success).toBe(false);
  });
});
