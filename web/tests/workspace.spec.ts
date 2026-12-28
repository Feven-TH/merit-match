import { test, expect, type Page } from "@playwright/test";

async function discover(page: Page) {
  await page.goto("/discover");
  await expect(page.getByRole("heading", { name: "Find your next chapter." })).toBeVisible();
  await expect(page.locator(".opportunity-row:visible")).toHaveCount(5);
}

test("theme persists and all layouts fit the viewport", async ({ page }, testInfo) => {
  test.setTimeout(90000);
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.emulateMedia({ colorScheme: "light" });
  await discover(page);
  await page.getByRole("button", { name: "Switch to dark theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(page.getByRole("button", { name: "Switch to light theme" })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("discovery-dark.png"), fullPage: true });
  await page.getByRole("button", { name: "Switch to light theme" }).click();
  await page.screenshot({ path: testInfo.outputPath("discovery-light.png"), fullPage: true });
  for (const path of ["/", "/discover", "/saved", "/applications", "/portfolio", "/settings", "/auth", "/onboarding"]) {
    await page.goto(path);
    await expect(page.locator("h1, .auth-form-wrap h2").first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
  }
  expect(errors).toEqual([]);
});

test("search, filters, sorting, and empty state", async ({ page }) => {
  await discover(page);
  await page.getByRole("button", { name: "Filters", exact: true }).click();
  await page.getByLabel("Remote opportunities only").check();
  await expect(page.locator(".opportunity-row:visible")).toHaveCount(2);
  await page.getByRole("button", { name: "Scholarships", exact: true }).click();
  await expect(page.getByRole("heading", { name: "No opportunities found." })).toBeVisible();
  await page.getByRole("button", { name: "Clear filters", exact: true }).click();
  await page.getByRole("textbox", { name: "Search opportunities" }).fill("horizon");
  await expect(page.locator(".opportunity-row:visible")).toHaveCount(1);
  await page.getByRole("button", { name: "Clear search" }).click();
  const sort = page.getByLabel("Sort opportunities");
  if (await sort.isVisible()) {
    await sort.selectOption("Closing soon");
    await expect(page.locator(".opportunity-row:visible").first()).toContainText("Women in technology scholarship");
  }
});

test("save persists, mobile detail opens, and application status updates", async ({ page }, testInfo) => {
  await discover(page);
  await page.locator(".opportunity-row:visible").first().getByRole("button", { name: "Save Graduate software engineer", exact: true }).click();
  await page.getByRole("link", { name: /^Saved/ }).click();
  await expect(page.locator(".opportunity-row:visible")).toHaveCount(3);
  await page.reload();
  await expect(page.locator(".opportunity-row:visible")).toHaveCount(3);
  await page.goto("/discover");
  await page.locator(".opportunity-row:visible").filter({ hasText: "Women in technology scholarship" }).getByRole("button", { pressed: false }).first().click();
  await expect(page.locator(".opportunity-detail:visible h2")).toHaveText("Women in technology scholarship");
  if (testInfo.project.name === "mobile") await expect(page.getByRole("button", { name: "Back to opportunities" })).toBeVisible();
  await page.getByRole("button", { name: "Track application", exact: true }).click();
  await page.getByRole("link", { name: "Applications", exact: true }).click();
  const row = page.locator(".application-table-row:visible").filter({ hasText: "Women in technology scholarship" });
  await row.getByRole("combobox").selectOption("Interview");
  await page.reload();
  await expect(row.getByRole("combobox")).toHaveValue("Interview");
  await row.getByRole("button", { name: /Remove/ }).click();
  await expect(row).toHaveCount(0);
});

test("portfolio validates links and supports adding and removing projects", async ({ page }) => {
  await page.goto("/portfolio");
  await page.getByRole("button", { name: "Add a project", exact: true }).click();
  await page.getByLabel("Project name").fill("My learning journal");
  await page.getByLabel("Project link").fill("javascript:alert(1)");
  await page.getByLabel("The story behind it").fill("A small project documenting what I learned this year.");
  await page.getByRole("button", { name: "Save project" }).click();
  await expect(page.getByText("Use an http or https link.")).toBeVisible();
  await page.getByLabel("Project link").fill("https://example.org/journal");
  await page.getByRole("button", { name: "Save project" }).click();
  await expect(page.getByRole("heading", { name: "My learning journal" })).toBeVisible();
  await page.getByRole("button", { name: "Remove My learning journal" }).click();
  await expect(page.getByRole("heading", { name: "My learning journal" })).toHaveCount(0);
});

test("authentication form validates and signup explains email confirmation", async ({ page }) => {
  await page.route("https://auth.example.test/auth/v1/signup**", route => route.fulfill({ json: { user: { id: "test", email: "demo@example.test", identities: [] }, session: null } }));
  await page.goto("/auth");
  await page.getByRole("button", { name: "Sign in to your workspace" }).click();
  await expect(page.getByText("Enter a valid email address.")).toBeVisible();
  await expect(page.getByText("Use at least 8 characters.")).toBeVisible();
  await page.getByRole("button", { name: "Create account", exact: true }).click();
  await page.getByLabel("Email address").fill("demo@example.test");
  await page.getByLabel("Password", { exact: true }).fill("test-password-123");
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Create your account", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Check your inbox");
});

test("signed-in profile uses backend bearer token, handles failure, and saves validated values", async ({ page }) => {
  const user = { id: "11111111-1111-1111-1111-111111111111", aud: "authenticated", role: "authenticated", email: "demo@example.test", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" };
  const token = `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.${Buffer.from(JSON.stringify({ sub: user.id, aud: "authenticated", role: "authenticated", exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url")}.test`;
  await page.route("https://auth.example.test/auth/v1/**", route => route.fulfill({ json: route.request().url().includes("/user") ? user : { access_token: token, refresh_token: "test-refresh-token", token_type: "bearer", expires_in: 3600, user } }));
  let fail = true;
  let saved: Record<string, unknown> | null = null;
  await page.route("**/api/backend/api/v1/profile", async route => {
    expect(route.request().headers()["authorization"]).toBe(`Bearer ${token}`);
    if (route.request().method() !== "GET") saved = route.request().postDataJSON();
    await route.fulfill({ status: fail ? 503 : saved ? 200 : 404, json: saved ? { ...saved, id: user.id } : { detail: "test" } });
  });
  await page.goto("/auth");
  await page.getByLabel("Email address").fill("demo@example.test");
  await page.getByLabel("Password", { exact: true }).fill("test-password-123");
  await page.getByRole("button", { name: "Sign in to your workspace" }).click();
  await expect(page).toHaveURL("/");
  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: "Something needs attention" })).toBeVisible();
  fail = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await page.getByLabel("Full name").fill("Test Applicant");
  await page.getByLabel("Country of residence").fill("Ethiopia");
  await page.getByLabel("Skills & interests").fill("Python, TypeScript");
  await page.getByRole("button", { name: "Save profile", exact: true }).click();
  await expect(page.getByText("Your profile has been saved.")).toBeVisible();
  expect(saved).toMatchObject({ full_name: "Test Applicant", country_of_residence: "Ethiopia", skills: ["Python", "TypeScript"] });
});
