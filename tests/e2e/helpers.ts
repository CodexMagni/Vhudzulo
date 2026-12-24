import { readdir, readFile } from "node:fs/promises";
import { expect, test as base, type Page } from "@playwright/test";
import pg from "pg";
import { totp } from "../totp";

export { expect };
export const DEMO_PASSWORD = "marula-tree-demo-27";
export const PASSWORD = "blue kettle walks home";

const number = () => 1 + Math.floor(Math.random() * 250);
/** Each test, and each extra person in it, counts as a separate visitor, so login limits do not mix. */
export const asVisitor = () => ({ "x-forwarded-for": `10.${number()}.${number()}.${number()}` });

export const test = base.extend({
  extraHTTPHeaders: async ({}, provide) => provide(asVisitor()),
});

export async function logIn(page: Page, key: string) {
  await page.goto("/login");
  await page.getByLabel("Email address").fill(`${key}@vhudzulo.test`);
  await page.getByLabel("Password").fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("heading", { name: /^Hello/ })).toBeVisible();
}

/** The link in the newest email to this address. */
export async function mailLink(to: string) {
  let url = "";
  await expect.poll(async () => {
    const file = (await readdir(".local/mail-e2e").catch(() => [])).filter((f) => f.endsWith(`-${to}.json`)).sort().at(-1);
    if (file) url = JSON.parse(await readFile(`.local/mail-e2e/${file}`, "utf8")).url;
    return url;
  }).not.toBe("");
  return url;
}

export const freshEmail = (name: string) => `${name}-${Date.now()}-${number()}@vhudzulo.test`;

/** Fills in the registration form that is already open, then follows the emailed link. */
export async function register(page: Page, name: string, email: string) {
  // The question is left out when the page they came from already answers it.
  if (await page.getByRole("group", { name: "I want to" }).count()) await page.getByText("Find a home", { exact: true }).click();
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("checkbox", { name: /I accept/ }).check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Check your email.")).toBeVisible();
  await expect.poll(() => mailLink(email)).toContain("verify-email");
  await page.goto(await mailLink(email));
}

const PHOTOS = ["public/demo/pavilion-day.webp", "public/demo/cottage-day.webp"];
export const noSidewaysScroll = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

/** From the "Add a listing" page to "waiting for review". Returns the listing's editor address. */
export async function submitListing(page: Page, title: string) {
  await expect(page.getByRole("heading", { name: "Add a listing" })).toBeVisible();
  await page.getByLabel("Title").fill(title);
  await page.getByLabel("Suburb").selectOption({ label: "Melville" });
  await page.getByLabel("Price in rand").fill("1 850 000");
  await page.getByRole("button", { name: "Save draft and continue" }).click();
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  await expect(page.getByRole("button", { name: "Send for review" })).toBeDisabled();

  await page.getByLabel("Choose photos").setInputFiles(PHOTOS);
  await expect(page.getByText("2 of 20.")).toBeVisible({ timeout: 30_000 }); // Two photos are converted to several sizes.
  await page.getByRole("button", { name: "Use photo 2 as cover" }).click();
  await expect(page.getByRole("button", { name: "Use photo 2 as cover" })).toBeDisabled();

  await page.getByLabel("Description").fill("A bright family home on a quiet street, close to the park and the shops.");
  await page.getByLabel("Bedrooms").fill("3");
  await page.getByLabel("Bathrooms").fill("2.5");
  await page.getByLabel("Garden").check();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Your changes have been saved.")).toBeVisible();
  await noSidewaysScroll(page);
  await page.getByRole("button", { name: "Send for review" }).click();
  await expect(page.getByText("Pending review.")).toBeVisible();
  return page.url();
}

/** Registers a new person, gives them a staff role and turns on two-factor login in the browser. */
export async function becomeModerator(page: Page, name: string, role: "LISTING_MODERATOR" | "COMMUNITY_MODERATOR" | "ADMIN" = "LISTING_MODERATOR") {
  const email = freshEmail("moderator");
  await page.goto("/register");
  await register(page, name, email);
  const db = new pg.Client({ connectionString: process.env.E2E_DATABASE_URL ?? "postgresql://vhudzulo:vhudzulo@localhost:54329/vhudzulo_e2e" });
  await db.connect();
  await db.query(`INSERT INTO "StaffRole" ("id", "userId", "role") SELECT gen_random_uuid(), "id", $2::"StaffRoleName" FROM "User" WHERE "email" = $1`, [email, role]);
  await db.end();
  await page.goto("/staff/listings");
  await page.getByLabel("Your password").fill(PASSWORD);
  await page.getByRole("button", { name: "Set up two-factor login" }).click();
  const secret = await page.getByTestId("totp-secret").textContent();
  await page.getByLabel("3. Enter the 6-digit code").fill(totp(secret!));
  await page.getByRole("button", { name: "Turn on two-factor login" }).click();
  await expect(page.getByText("On. You need a code")).toBeVisible();
}
