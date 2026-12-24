/** Day 3: "the complete core journey works from registration to a viewing request." */
import { asVisitor, expect, freshEmail, logIn, noSidewaysScroll, register, submitListing, test } from "./helpers";
import { becomeModerator, mailLink } from "./helpers";

test("the core journey: submit, approve, find, save, enquire, reply, request and confirm", async ({ page, browser, baseURL }, info) => {
  test.setTimeout(170_000);
  const title = `Journey home ${info.project.name}`;
  const another = async () => (await browser.newContext({ baseURL, extraHTTPHeaders: asVisitor(), viewport: page.viewportSize() })).newPage();
  const [provider, moderator] = [await another(), await another()];

  await logIn(provider, "provider");
  await provider.goto("/provide/listings/new");
  await submitListing(provider, title);

  await becomeModerator(moderator, "Listing Moderator");
  await moderator.goto("/staff/listings");
  await moderator.getByRole("link", { name: new RegExp(title) }).click();
  await moderator.getByLabel("Approve and publish").check();
  await moderator.getByRole("button", { name: "Save decision" }).click();
  await expect(moderator.getByText("Give a reason of at least 5 characters.")).toBeVisible();
  await moderator.getByLabel("Approve and publish").check();
  await moderator.getByLabel("Reason").fill("Photos and details are complete.");
  await moderator.getByRole("button", { name: "Save decision" }).click();
  await expect(moderator.getByRole("heading", { name: "Published" })).toBeVisible();
  await noSidewaysScroll(moderator);

  // A guest finds it by suburb, with a spelling mistake, and price.
  await page.goto("/search");
  await page.getByPlaceholder("Suburb, city or keyword").fill("melvile");
  if (info.project.name === "phone") await page.getByRole("button", { name: "Filter and sort" }).click();
  await page.getByLabel("Lowest price (R)").fill("1 800 000");
  await page.getByLabel("Highest price (R)").fill("1 900 000");
  await page.getByRole("button", { name: "Show homes" }).click();
  await expect(page).toHaveURL(/q=melvile&min=1800000&max=1900000|min=1800000/);
  await noSidewaysScroll(page);
  await page.getByRole("link", { name: new RegExp(title) }).click();
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();

  // Registering brings them back to the same property.
  const email = freshEmail("seeker");
  await page.getByRole("link", { name: "Log in to contact the provider" }).click();
  await page.getByRole("link", { name: "Create an account" }).click();
  await register(page, "Home Seeker", email);
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();

  const heart = page.getByRole("button", { name: `Save ${title}` });
  await heart.click();
  await expect(heart).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Send an enquiry" }).click();
  await page.getByLabel("Your message").fill("Is this home still available?");
  await page.getByRole("button", { name: "Send enquiry" }).click();
  await expect(page.getByText("Your enquiry has been sent.")).toBeVisible();
  await page.getByRole("button", { name: "Request a viewing" }).click();
  await page.getByLabel("Preferred date and time").fill(`${new Date(Date.now() + 4 * 86_400_000).toISOString().slice(0, 10)}T11:30`);
  await page.getByRole("button", { name: "Send request" }).click();
  await expect(page.getByText("Your viewing request has been sent.")).toBeVisible();
  await noSidewaysScroll(page);

  await provider.goto("/provide/enquiries");
  await provider.getByRole("link", { name: new RegExp(title) }).click();
  await provider.getByLabel("Your reply").fill("Yes, and you are welcome to visit.");
  await provider.getByRole("button", { name: "Send reply" }).click();
  await expect(provider.getByRole("listitem").filter({ hasText: "Yes, and you are welcome to visit." })).toBeVisible();
  await provider.goto("/provide/viewings");
  await provider.getByRole("listitem").filter({ hasText: title }).getByRole("button", { name: /Confirm this time/ }).click();
  await expect(provider.getByRole("listitem").filter({ hasText: title }).getByText("Confirmed", { exact: true })).toBeVisible();
  await noSidewaysScroll(provider);

  // The seeker gets the email and sees all three in the dashboard.
  await expect.poll(() => mailLink(email)).toContain("/dashboard/viewings");
  await page.goto(await mailLink(email));
  await expect(page.getByText("Confirmed", { exact: true })).toBeVisible();
  await expect(page.getByText(/11:30/)).toBeVisible();
  await page.goto("/dashboard/enquiries");
  await page.getByRole("link", { name: new RegExp(title) }).click();
  await expect(page.getByText("Yes, and you are welcome to visit.")).toBeVisible();
  await page.goto("/dashboard/favourites");
  await expect(page.getByRole("link", { name: new RegExp(title) })).toBeVisible();

  // Marked as sold, it leaves the site, and the saved home says so.
  provider.on("dialog", (d) => d.accept());
  await provider.goto("/provide/listings");
  await provider.getByRole("link", { name: new RegExp(title) }).click();
  await provider.getByRole("button", { name: "Mark as sold" }).click();
  await expect(provider.getByText("Sold.")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "No longer available" })).toBeVisible();
});

test("a search that finds nothing helps, and its address can be shared", async ({ page }) => {
  await page.goto("/search?category=SALE&min=99000000&sort=price-low");
  await expect(page.getByText("No homes match this search yet.")).toBeVisible();
  await page.getByRole("link", { name: "Clear filters" }).first().click();
  await expect(page).toHaveURL(/category=SALE&sort=price-low/);
  await expect(page.getByRole("heading", { level: 3 }).first()).toBeVisible();
  await page.getByRole("button", { name: /^Save / }).first().click();
  await expect(page).toHaveURL(/\/login\?next=/);
});
