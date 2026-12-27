import { test, expect } from "@playwright/test";
import { syntheticContext } from "./chat-fixtures";
const profile = {
  source: "demo",
  name: "locations/1",
  accountName: "accounts/1",
  title: "Synthetic Orchard",
  address: "Demo district",
  category: "Shop",
  description: "Fictional profile",
  website: null,
  phone: null,
  hours: [],
  mapsUrl: null,
  retrievedAt: "2026-12-27",
};
const keys = [
  "businessOverview",
  "profileReview",
  "customerReviewInsights",
  "photoInsights",
  "problemsIdentified",
  "optimizationSuggestions",
  "suggestedReviewResponses",
  "suggestedNextSteps",
];
const report = {
  id: "11111111-1111-4111-8111-111111111111",
  source: "demo",
  profile,
  generatedAt: "2026-12-27",
  coverage: { reviews: 0, photosAvailable: 0, photosAnalyzed: 0 },
  reviews: [],
  photos: [],
  sections: Object.fromEntries(
    keys.map((key) => [
      key,
      [{ text: "Synthetic finding", evidence: ["profile"] }],
    ]),
  ),
};
test("single primary action drives server stages and reports completion while away", async ({
  page,
}, info) => {
  let mode = "idle";
  await page.route("**/api/session", (r) =>
    r.fulfill({
      json: {
        messages: [],
        context: { ...syntheticContext, confirmed: true },
        availability: { chat: true, voice: false },
      },
    }),
  );
  await page.route("**/api/google/status", (r) =>
    r.fulfill({
      json: {
        configured: false,
        connection: "demo",
        consent: "not_decided",
        selectedProfile: profile,
      },
    }),
  );
  await page.route("**/api/analysis/history?*", (r) =>
    r.fulfill({
      json: { reports: [], businesses: [], total: 0, offset: 0, limit: 20 },
    }),
  );
  await page.route("**/api/analysis", (r) =>
    r.fulfill({
      json: {
        status: mode,
        stage: mode === "running" ? "photos" : null,
        report: mode === "complete" ? report : null,
      },
    }),
  );
  await page.route("**/api/analysis/start", (r) => {
    mode = "running";
    return r.fulfill({
      json: { status: "running", stage: "photos", report: null },
    });
  });
  await page.goto("/workspace");
  await expect(page.locator('[aria-current="step"]')).toContainText(
    "Analyzing",
  );
  await expect(
    page.getByRole("button", { name: "Analyze profile", exact: true }),
  ).toHaveCount(1);
  await page
    .getByRole("button", { name: "Analyze profile", exact: true })
    .click();
  await expect(
    page.getByRole("button", {
      name: "Inspecting available photos",
      exact: true,
    }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Conversation", exact: true }).click();
  mode = "complete";
  await expect(page.getByLabel("Report ready", { exact: true })).toBeVisible({
    timeout: 10000,
  });
  await expect(
    page.getByRole("button", { name: "View report", exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: `docs/verification/ux-${info.project.name}-ready.png`,
    fullPage: true,
  });
  const composer = page.locator(".composer-area");
  await expect(composer).toHaveCSS("position", "sticky");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test("Saved dashboard groups two businesses and filters their snapshots", async ({
  page,
}, info) => {
  await page.route("**/api/session", (r) =>
    r.fulfill({
      json: {
        messages: [],
        context: { ...syntheticContext, confirmed: true },
        availability: { chat: true },
      },
    }),
  );
  await page.route("**/api/google/status", (r) =>
    r.fulfill({
      json: {
        configured: false,
        connection: "disconnected",
        consent: "not_decided",
        selectedProfile: null,
      },
    }),
  );
  await page.route("**/api/analysis", (r) =>
    r.fulfill({ json: { status: "idle", stage: null, report: null } }),
  );
  const reports = [
    {
      id: report.id,
      title: profile.title,
      source: "demo",
      accountName: "accounts/1",
      locationName: "locations/1",
      generatedAt: report.generatedAt,
    },
    {
      id: "22222222-2222-4222-8222-222222222222",
      title: "Synthetic East",
      source: "demo",
      accountName: "accounts/1",
      locationName: "locations/2",
      generatedAt: report.generatedAt,
    },
  ];
  const businesses = reports.map((item) => ({
    ...item,
    key: JSON.stringify([item.source, item.accountName, item.locationName]),
    reportCount: 1,
    latestGeneratedAt: item.generatedAt,
    latestReportId: item.id,
  }));
  await page.route("**/api/analysis/history?*", (r) =>
    r.fulfill({
      json: { reports, businesses, total: 2, offset: 0, limit: 20 },
    }),
  );
  await page.route("**/api/analysis/history/*", (r) =>
    r.fulfill({ json: { report } }),
  );
  await page.goto("/workspace?view=saved");
  await expect(page.getByRole("heading", { level: 2 })).toHaveCount(2);
  await page
    .getByLabel("Filter by business")
    .selectOption({ label: "Synthetic East" });
  await expect(page.getByRole("heading", { level: 2 })).toHaveCount(1);
  await page.screenshot({
    path: `docs/verification/ux-${info.project.name}-saved.png`,
    fullPage: true,
  });
});

test("browser tab exposes the Branvidia icon",async({page})=>{
 await page.goto("/");await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href',/icon\.svg/);
 const response=await page.request.get('/icon.svg');expect(response.ok()).toBe(true);expect(response.headers()['content-type']).toContain('image/svg+xml');
});
