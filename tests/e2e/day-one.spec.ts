/** Day 1: "a person can register, log in and see only what their role allows." */
import { DEMO_PASSWORD, expect, logIn, mailLink, test } from "./helpers";

test("a guest browses the home page and a property", async ({ page }) => {
  const problems: string[] = [];
  page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Find a Place. Discover a Community.");
  await page.getByPlaceholder("Suburb, city or keyword").fill("rosebank");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page).toHaveURL(/\/search\?q=rosebank/);
  await expect(page.getByRole("heading", { level: 3 })).toHaveText(["Skyline Apartment"]);
  await page.getByRole("link", { name: /Skyline Apartment/ }).click();
  await expect(page.getByText("R 14 500 / month")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect(problems).toEqual([]);
});

test("a new person registers, confirms their email and saves a profile", async ({ page }, info) => {
  const email = `new-${info.project.name}-${Date.now()}@vhudzulo.test`;
  await page.goto("/register");
  await page.getByLabel("Full name").fill("Test Person");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password").fill("blue kettle walks home");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Accept the terms and privacy notice to create an account.")).toBeVisible();

  await expect(page.getByText("Choose what you want to do.")).toBeVisible();
  await page.getByText("Find a home", { exact: true }).click();
  await page.getByRole("checkbox", { name: /I accept/ }).check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Check your email.")).toBeVisible();

  await page.goto(await mailLink(email));
  await expect(page.getByRole("heading", { name: "What are you looking for?" })).toBeVisible();
  await page.getByLabel("I want to").selectOption("RENT");
  await page.getByLabel("Where?").selectOption({ label: "Gauteng" });
  await page.getByRole("button", { name: "Finish" }).click();
  await expect(page.getByRole("heading", { name: "Hello, Test" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Homes for you" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Skyline Apartment/ })).toBeVisible();
  await page.goto("/dashboard/profile");
  await page.getByLabel("Phone number").fill("082 123 4567");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText("Your profile has been saved.")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Phone number")).toHaveValue("082 123 4567");
});

test("each account reaches its own area and nothing else", async ({ browser, baseURL }) => {
  test.setTimeout(100_000);
  const expectations: [string, string | null][] = [["seeker", null], ["provider", "My listings"], ["agent", "Marula Homes"], ["owner-b", "Protea Realty"]];
  for (const [i, [key, area]] of expectations.entries()) {
    const context = await browser.newContext({ baseURL, extraHTTPHeaders: { "x-forwarded-for": `10.9.${Math.floor(Math.random() * 250)}.${i + 1}` } });
    const page = await context.newPage();
    await logIn(page, key);
    if (area) await expect(page.getByRole("link", { name: new RegExp(area) })).toBeVisible();
    else await expect(page.getByRole("heading", { name: "Your workspaces" })).toHaveCount(0);
    for (const path of ["/staff/users", "/staff/listings"]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { name: "We could not find that page" })).toBeVisible();
    }
    await context.close();
  }
});

test("staff are sent to set up two-factor login first", async ({ page }) => {
  await logIn(page, "admin");
  await page.goto("/staff/users");
  await expect(page).toHaveURL(/dashboard\/security/);
  await page.getByLabel("Your password").fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "Set up two-factor login" }).click();
  await expect(page.getByAltText("QR code for your authenticator app")).toBeVisible();
});

test("the API refuses guests and requests from other sites", async ({ request, baseURL }) => {
  expect((await request.get("/api/me")).status()).toBe(401);
  expect((await request.patch("/api/me", { headers: { origin: "https://evil.example" }, data: {} })).status()).toBe(403);
  const id = "00000000-0000-4000-8000-000000000000";
  expect((await request.put(`/api/staff/users/${id}/roles`, { headers: { origin: baseURL! }, data: { role: "ADMIN", granted: true } })).status()).toBe(404);
});
