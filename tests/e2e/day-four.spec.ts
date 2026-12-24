/** Day 4: community and moderation, administration, and keyboard and accessibility checks. */
import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { asVisitor, becomeModerator, expect, freshEmail, logIn, mailLink, noSidewaysScroll, PASSWORD, register, test } from "./helpers";

test("a reported comment is hidden, and its author can appeal", async ({ page, browser, baseURL }, info) => {
  test.setTimeout(150_000);
  const words = `Unkind words from ${info.project.name}`;
  const another = async () => (await browser.newContext({ baseURL, extraHTTPHeaders: asVisitor(), viewport: page.viewportSize() })).newPage();
  const [author, moderator] = [await another(), await another()];

  // A new person joins, and comments on a discussion.
  await author.goto("/register");
  await register(author, "Kagiso Writer", freshEmail("writer"));
  await author.goto("/areas");
  await author.getByRole("link", { name: /^Rosebank/ }).first().click();
  await author.getByRole("link", { name: /walk to the station/ }).click();
  await expect(author.getByRole("heading", { level: 1, name: /walk to the station/ })).toBeVisible();
  const address = author.url();
  await author.getByRole("button", { name: /^Comment/ }).click();
  await author.getByLabel("Your comment").fill(words);
  await author.getByRole("button", { name: "Post comment" }).click();
  await expect(author.getByText(words)).toBeVisible();
  await expect(author.getByRole("listitem").filter({ hasText: words }).getByText("Kagiso W.", { exact: true })).toBeVisible();
  await noSidewaysScroll(author);

  await logIn(page, "seeker");
  await page.goto(address);
  const comment = page.getByRole("listitem").filter({ hasText: words });
  await comment.getByRole("button", { name: /Helpful/ }).click();
  await expect(comment.getByRole("button", { name: /Helpful \(1\)/ })).toBeVisible();
  await comment.getByRole("button", { name: /Report/ }).click();
  await comment.getByLabel("What is wrong with it?").selectOption("ABUSE");
  await comment.getByRole("button", { name: "Send report" }).click();
  await expect(page.getByText("Thank you. A moderator will look at it.")).toBeVisible();

  await becomeModerator(moderator, "Community Helper", "COMMUNITY_MODERATOR");
  await moderator.goto("/staff/reports");
  const report = moderator.getByRole("listitem").filter({ hasText: words });
  await report.getByLabel("Hide it").check();
  await report.getByLabel("Reason").fill("Unkind to other people.");
  await report.getByRole("button", { name: "Save decision" }).click();
  await expect(moderator.getByText(words)).toHaveCount(0);
  await noSidewaysScroll(moderator);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText(words)).toHaveCount(0);

  await author.goto("/dashboard/posts");
  await expect(author.getByText("Unkind to other people.")).toBeVisible();
  await author.getByLabel("Do you disagree? Say why").fill("I was only joking with a friend.");
  await author.getByRole("button", { name: "Send appeal" }).click();
  await expect(author.getByText("Your appeal is waiting for a different moderator.")).toBeVisible();
  await moderator.reload();
  await expect(moderator.getByText("so another moderator must decide")).toBeVisible();
});

test("a review shows the correct label, and a visitor sees the provider's response", async ({ page }) => {
  await page.goto("/search?q=sunbird");
  await page.getByRole("link", { name: /Sunbird Villa/ }).click();
  const reviews = page.getByRole("region", { name: "Reviews" });
  await expect(reviews.getByRole("article").filter({ hasText: "Lindiwe D." })).toContainText("Verified viewing");
  await expect(reviews.getByRole("article").filter({ hasText: "Thabo M." })).toContainText("Unverified feedback");
  await expect(reviews.getByText("Response from the provider")).toBeVisible();

  await reviews.getByRole("link", { name: "Log in to write a review" }).click();
  await page.getByRole("link", { name: "Create an account" }).click();
  await register(page, "Review Writer", freshEmail("reviewer"));
  await expect(page.getByRole("heading", { level: 1, name: "Sunbird Villa" })).toBeVisible();
  await page.getByRole("button", { name: "Post review" }).click();
  await expect(page.getByText("Choose a rating.")).toBeVisible();
  await page.getByText("5", { exact: true }).click();
  await page.getByLabel("Your review").fill("The garden is lovely and the rooms are cool in summer.");
  await page.getByRole("button", { name: "Post review" }).click();
  await expect(reviews.getByRole("article").filter({ hasText: "Review W." })).toContainText("Unverified feedback");
  await expect(page.getByRole("button", { name: "Post review" })).toHaveCount(0);
});

test("an administrator suspends and restores an agency, and the audit records show it", async ({ page, browser, baseURL }, info) => {
  test.setTimeout(100_000);
  const guest = await (await browser.newContext({ baseURL, extraHTTPHeaders: asVisitor(), viewport: page.viewportSize() })).newPage();
  const reason = `Certificate under question, ${info.project.name}`;
  await becomeModerator(page, "Agency Admin", "ADMIN");
  await page.goto("/staff/agencies?q=protea");
  const agency = page.getByRole("listitem").filter({ hasText: "Protea Realty" });
  const change = async (verb: "Suspend" | "Restore") => {
    await agency.getByText(new RegExp(`^${verb}`)).first().click();
    await agency.getByLabel("Reason").fill(reason);
    await agency.getByRole("button", { name: new RegExp(`^${verb}`) }).click();
  };
  await change("Suspend");
  await expect(agency.getByText("Suspended", { exact: true })).toBeVisible();
  await guest.goto("/search?q=hilltop");
  await expect(guest.getByText("No homes match this search yet.")).toBeVisible();
  await change("Restore");
  await expect(agency.getByText("Active", { exact: true })).toBeVisible();
  await guest.reload();
  await expect(guest.getByRole("link", { name: /Hilltop House/ })).toBeVisible();
  await noSidewaysScroll(page);

  await page.goto("/staff/audit?group=agency");
  await expect(page.getByRole("listitem").filter({ hasText: reason })).toHaveCount(2);
  await noSidewaysScroll(page);
});

test("a new landlord picks a role, adds several photos at once, and visitors comment under a property", async ({ page }, info) => {
  test.setTimeout(100_000 * Number(process.env.E2E_FAR ?? 1));
  await page.goto("/register");
  await page.getByText("Rent out my own property").click();
  const email = freshEmail("landlord");
  await page.getByLabel("Full name").fill("New Landlord");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("checkbox", { name: /I accept/ }).check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Check your email.")).toBeVisible();
  await page.goto(await mailLink(email));
  await expect(page.getByRole("heading", { name: "Rent out my own property" })).toBeVisible();
  await page.getByRole("checkbox", { name: /provider terms/ }).check();
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByRole("heading", { name: "Add a listing" })).toBeVisible();
  await page.getByLabel("What are you advertising?").selectOption("RENT");
  await page.getByLabel("Title").fill("Room near the university");
  await page.getByLabel("Suburb").selectOption({ label: "Hatfield" });
  await page.getByLabel("Rent in rand").fill("4 500");
  await page.getByLabel("Photos").setInputFiles(["public/demo/pavilion-day.webp", "public/demo/cottage-day.webp", "public/demo/villa-dusk.webp"]);
  await expect(page.getByText("3 chosen.")).toBeVisible();
  await noSidewaysScroll(page);
  await page.getByRole("button", { name: "Save draft and continue" }).click();
  await expect(page.getByText("3 of 20.")).toBeVisible({ timeout: 40_000 });

  const words = `Is parking included? ${info.project.name}`;
  await page.goto("/property/VHU-10001");
  const comments = page.getByRole("region", { name: "Comments" });
  await comments.getByRole("button", { name: "Comment to this property" }).click();
  await comments.getByLabel("Your comment").fill(words);
  await comments.getByRole("button", { name: "Post comment" }).click();
  await expect(comments.getByText(words)).toBeVisible();
  await noSidewaysScroll(page);
  await page.goto("/property/VHU-10001");
  await expect(page.getByRole("region", { name: "Comments" }).getByText(words)).toBeVisible();
});

const axe = readFileSync("node_modules/axe-core/axe.min.js", "utf8");
async function accessible(page: Page, url: string) {
  await page.goto(url);
  await expect(page.locator("main[aria-busy]")).toHaveCount(0);
  await expect(page.locator("main")).toBeVisible();
  await page.evaluate(axe);
  const problems = await page.evaluate(async () => {
    type Result = { violations: { id: string; impact: string; nodes: { target: string[]; failureSummary: string }[] }[] };
    const { axe } = window as unknown as { axe: { run: (options: object) => Promise<Result> } };
    const { violations } = await axe.run({ runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] });
    return violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.slice(0, 3).map((n) => `${n.target.join(" ")} ${n.failureSummary.split("\n")[1] ?? ""}`).join(" | ")}`);
  });
  expect.soft(problems, url).toEqual([]);
}

test("the main pages pass the WCAG 2.1 AA scan", async ({ page }) => {
  test.setTimeout(120_000);
  for (const url of ["/", "/search", "/property/VHU-10001", "/areas", "/register", "/login", "/legal/privacy"]) await accessible(page, url);
  await page.goto("/areas");
  await page.getByRole("link", { name: /^Rosebank/ }).first().click();
  await page.waitForURL(/areas\/./);
  await accessible(page, page.url());
  await logIn(page, "agent");
  for (const url of ["/dashboard", "/dashboard/favourites", "/welcome", "/welcome?as=seeker", "/dashboard/profile", "/dashboard/posts", "/provide/listings", "/provide/enquiries", "/provide/viewings", "/provide/listings/new"]) await accessible(page, url);
});

test("a person can search, open a home and log in with the keyboard alone", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#main$/);
  await page.goto("/search");
  const tabTo = async (name: RegExp | string, role: "link" | "button" | "textbox") => {
    const target = page.getByRole(role, { name }).first();
    for (let i = 0; i < 60; i++) {
      if (await target.evaluate((el) => el === document.activeElement)) return;
      await page.keyboard.press("Tab");
    }
    throw new Error(`The keyboard never reached ${name}`);
  };
  await tabTo("Search by place, property type or keyword", "textbox");
  await page.keyboard.type("rosebank");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/q=rosebank/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("rosebank");
  await tabTo(/Skyline Apartment/, "link");
  const outline = await page.evaluate(() => { const s = getComputedStyle(document.activeElement!); return s.outlineStyle !== "none" || s.boxShadow !== "none"; });
  expect(outline, "the focused home is visibly marked").toBe(true);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: "Skyline Apartment" })).toBeVisible();
  await tabTo("Log in to contact the provider", "link");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/login/);
});
