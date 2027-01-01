import { expect, type Page, test } from "@playwright/test";
import { sampleResult } from "../web/lib/sample-result";

const completed = {
  status: "completed",
  result: { ...sampleResult, verdict: "hot", totalScore: 88, summary: "A strong lead." },
};

interface Backend {
  start?: { status: number; body: unknown };
  states?: unknown[];
  signedIn?: boolean;
}

const PASSWORD = "test-password";
const refused = {
  status: 401,
  json: { code: "unauthorized", message: "That password is not right.", requestId: "req_1" },
};

/** Stands in for the API routes. Returns the leads that were accepted. */
async function fakeBackend(
  page: Page,
  { start, states = [completed], signedIn = true }: Backend = {},
) {
  const sent: unknown[] = [];
  let session = signedIn;
  let polls = 0;

  await page.route("**/api/session", async (route) => {
    const method = route.request().method();
    if (method === "GET") return route.fulfill({ json: { signedIn: session } });
    if (method === "DELETE") {
      session = false;
      return route.fulfill({ status: 204 });
    }
    const { password } = route.request().postDataJSON() as { password: string };
    if (password !== PASSWORD) return route.fulfill(refused);
    session = true;
    return route.fulfill({ status: 204 });
  });
  await page.route("**/api/analyze", async (route) => {
    if (!session) return route.fulfill(refused);
    sent.push(route.request().postDataJSON());
    await route.fulfill({
      status: start?.status ?? 202,
      json: start?.body ?? { runId: "run_abc12345", requestId: "req_1" },
    });
  });
  await page.route("**/api/analyze/*", async (route) => {
    await route.fulfill({ json: states[Math.min(polls++, states.length - 1)] });
  });
  return sent;
}

async function fillLead(page: Page) {
  await page.getByLabel("Contact name").fill("Priya Shah");
  await page.getByLabel("Company", { exact: true }).fill("Northwind Logistics");
  await page.getByLabel("What do they need?").fill("We retype 900 delivery notes a week.");
}

const analyze = (page: Page) => page.getByRole("button", { name: "Analyze lead" }).click();
const panel = (page: Page) => page.getByRole("region", { name: "Analysis" });
const dialog = (page: Page) => page.getByRole("dialog");
const nav = (page: Page) => page.getByRole("navigation", { name: "Main" });

async function enterPassword(page: Page, password: string) {
  await dialog(page).getByLabel("Access password").fill(password);
  await dialog(page).getByRole("button", { name: "Sign in" }).click();
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("analyzes a lead and shows the verdict", async ({ page }) => {
  const sent = await fakeBackend(page, {
    states: [{ status: "pending", phase: "running" }, completed],
  });
  await fillLead(page);

  await analyze(page);

  await expect(panel(page).getByRole("heading", { name: "Analyzing the lead" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Analyzing…" })).toBeDisabled();
  await expect(panel(page).getByRole("heading", { name: "Hot" })).toBeVisible();
  await expect(panel(page).getByText("A strong lead.")).toBeVisible();
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({ name: "Priya Shah", company: "Northwind Logistics" });
});

test("points out missing fields without calling the server", async ({ page }) => {
  const sent = await fakeBackend(page);

  await analyze(page);

  await expect(page.getByText("Name is required")).toBeVisible();
  await expect(page.getByText("Company is required")).toBeVisible();
  await expect(page.getByText("What they need is required")).toBeVisible();
  await expect(page.getByLabel("Contact name")).toBeFocused();
  expect(sent).toHaveLength(0);
});

test("keeps the password out of the lead form", async ({ page }) => {
  await expect(page.getByLabel("Access password")).toHaveCount(0);
});

test("asks a signed-out visitor to sign in, then runs the analysis", async ({ page }) => {
  const sent = await fakeBackend(page, { signedIn: false });
  await fillLead(page);
  await analyze(page);

  await expect(dialog(page).getByRole("heading", { name: "Sign in to analyze" })).toBeVisible();
  await enterPassword(page, PASSWORD);

  await expect(panel(page).getByRole("heading", { name: "Hot" })).toBeVisible();
  await expect(dialog(page)).toHaveCount(0);
  expect(sent).toHaveLength(1);
  expect(JSON.stringify(sent[0])).not.toContain(PASSWORD);
});

test("stays on the sign-in popup after a wrong password", async ({ page }) => {
  const sent = await fakeBackend(page, { signedIn: false });
  await fillLead(page);
  await analyze(page);

  await enterPassword(page, "nope");

  await expect(dialog(page).getByText("That password is not right.")).toBeVisible();
  expect(sent).toHaveLength(0);
});

test("can close the sign-in popup and keep the lead", async ({ page }) => {
  await fakeBackend(page, { signedIn: false });
  await fillLead(page);
  await analyze(page);

  await dialog(page).getByRole("button", { name: "Cancel" }).click();

  await expect(dialog(page)).toHaveCount(0);
  await expect(page.getByLabel("Contact name")).toHaveValue("Priya Shah");
  await expect(page.getByRole("button", { name: "Analyze lead" })).toBeEnabled();
});

test("signs in and out from the top of the page", async ({ page }) => {
  await fakeBackend(page, { signedIn: false });
  await page.reload();

  await nav(page).getByRole("button", { name: "Sign in" }).click();
  await enterPassword(page, PASSWORD);
  await nav(page).getByRole("button", { name: "Sign out" }).click();

  await expect(nav(page).getByRole("button", { name: "Sign in" })).toBeVisible();
});

test("keeps what was typed after a server error, and can try again", async ({ page }) => {
  await fakeBackend(page, {
    start: {
      status: 502,
      body: {
        code: "upstream_unavailable",
        message: "The analysis service is not responding.",
        requestId: "req_42",
      },
    },
  });
  await fillLead(page);
  await analyze(page);
  await expect(panel(page).getByText("The analysis service is not responding.")).toBeVisible();
  await expect(panel(page).getByText("Reference: req_42")).toBeVisible();
  await expect(page.getByLabel("What do they need?")).toHaveValue(/900 delivery notes/);

  await page.unrouteAll();
  await fakeBackend(page);
  await panel(page).getByRole("button", { name: "Try again" }).click();

  await expect(panel(page).getByRole("heading", { name: "Hot" })).toBeVisible();
});

test("explains a failed run", async ({ page }) => {
  await fakeBackend(page, {
    states: [{ status: "failed", message: "The analysis took too long and was stopped." }],
  });
  await fillLead(page);

  await analyze(page);

  await expect(panel(page).getByText("took too long")).toBeVisible();
});

test("shows the sample result without a password or any request", async ({ page }) => {
  const sent = await fakeBackend(page);

  await page.getByRole("button", { name: "View sample result" }).click();

  await expect(panel(page).getByRole("heading", { name: "Warm" })).toBeVisible();
  await expect(panel(page).getByText("Sample result for a made-up lead.")).toBeVisible();
  expect(sent).toHaveLength(0);
});

test("keeps the draft across a reload", async ({ page }) => {
  await fillLead(page);

  await page.reload();

  await expect(page.getByLabel("Contact name")).toHaveValue("Priya Shah");
});

test("fits a phone screen and brings the result into view", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });

  await page.getByRole("button", { name: "View sample result" }).click();

  await expect(panel(page).getByRole("heading", { name: "Warm" })).toBeInViewport();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test("shows how leads are scored above the form on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const guide = page.getByTestId("phone-guide");

  await expect(guide).toBeVisible();
  const guideBox = await guide.boundingBox();
  const firstField = await page.getByLabel("Contact name").boundingBox();
  expect(guideBox!.y).toBeLessThan(firstField!.y);
  // The same guide is not shown a second time under the form.
  expect((await panel(page).boundingBox())!.height).toBeLessThanOrEqual(1);
});

test("shows the scoring guide only in the side panel on a wide screen", async ({ page }) => {
  await expect(page.getByTestId("phone-guide")).toBeHidden();
  await expect(panel(page).getByRole("heading", { name: "Scored out of 100" })).toBeVisible();
});

test("opens the form from the top of the page", async ({ page }) => {
  await page.getByRole("link", { name: "Analyze a lead" }).first().click();

  await expect(page.getByLabel("Contact name")).toBeInViewport();
});

test("brings a live result into view on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await fakeBackend(page);
  await fillLead(page);

  await analyze(page);

  await expect(panel(page).getByRole("heading", { name: "Hot" })).toBeInViewport();
});
