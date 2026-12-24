/** Day 2: "a private provider and an agent can each submit a listing with photos." */
import { asVisitor, expect, freshEmail, logIn, mailLink, noSidewaysScroll, register, submitListing, test } from "./helpers";

test("a private seller registers and submits a listing with photos", async ({ page, browser, baseURL }) => {
  await page.goto("/provide/start?as=seller");
  await page.getByRole("link", { name: "Create an account" }).click();
  await register(page, "Private Seller", freshEmail("seller"));
  await expect(page.getByRole("heading", { name: "Sell my own property" })).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Accept the provider terms to continue.")).toBeVisible();
  await page.getByRole("checkbox", { name: /provider terms/ }).check();
  await page.getByRole("button", { name: "Continue" }).click();
  await submitListing(page, "Seller's own home");

  const preview = await page.getByRole("link", { name: "Preview" }).getAttribute("href");
  await page.goto(preview!);
  const photo = page.getByRole("img").first();
  await expect(photo).toBeVisible();
  expect(await photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  const photoUrl = await photo.evaluate((img: HTMLImageElement) => img.currentSrc);

  const guest = await browser.newContext({ baseURL, extraHTTPHeaders: asVisitor() });
  expect((await guest.request.get(preview!)).status()).toBe(404);
  expect((await guest.request.get(photoUrl)).status()).toBe(404);
  await guest.close();
});

test("an owner invites an agent, who joins and submits a listing", async ({ page, browser, baseURL }) => {
  test.setTimeout(90_000);
  const email = freshEmail("agent");
  await logIn(page, "owner");
  await page.getByRole("link", { name: /Marula Homes/ }).click();
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("button", { name: "Send invitation" }).click();
  await expect(page.getByText("The invitation has been sent.")).toBeVisible();
  await noSidewaysScroll(page);

  const context = await browser.newContext({ baseURL, extraHTTPHeaders: asVisitor(), viewport: page.viewportSize() });
  const agent = await context.newPage();
  await agent.goto(await mailLink(email));
  await agent.getByRole("link", { name: "Create an account" }).click();
  await register(agent, "New Agent", email);
  await agent.getByRole("button", { name: "Accept and join" }).click();
  await expect(agent.getByRole("heading", { name: "Marula Homes (demo)" })).toBeVisible();

  await agent.getByLabel("Certificate number").fill("AGENT-77");
  await agent.getByLabel("Expiry date", { exact: true }).fill("2099-12-31");
  await agent.getByRole("button", { name: "Save certificate" }).click();
  await expect(agent.getByText("Your certificate details have been saved.")).toBeVisible();
  await agent.getByRole("link", { name: "Add a listing" }).click();
  const editor = await submitListing(agent, "Agent's first listing");
  await context.close();

  // The owner can open it. Another agency's owner cannot.
  await page.goto(editor);
  await expect(page.getByRole("heading", { level: 1, name: "Agent's first listing" })).toBeVisible();
  const other = await browser.newContext({ baseURL, extraHTTPHeaders: asVisitor() });
  const rival = await other.newPage();
  await logIn(rival, "owner-b");
  await rival.goto(editor);
  await expect(rival.getByRole("heading", { name: "We could not find that page" })).toBeVisible();
  await other.close();
});
