import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { emptyContext } from "./chat-fixtures";

test.beforeEach(async ({ page }) => {
  await page.route("**/api/analysis/history?*", (route) =>
    route.fulfill({
      json: { reports: [], businesses: [], total: 0, offset: 0, limit: 20 },
    }),
  );
});

test("report evidence links, print layout and accessibility work with a labelled demo report", async ({
  page,
}) => {
  const profile = {
    source: "demo",
    accountName: "accounts/demo-account",
    name: "locations/demo-location",
    title: "Orchard Grove Market — fictional sample",
    address: "Fictional Demo District",
    category: "Fruit and vegetable shop",
    description: "Seasonal produce and weekly family boxes.",
    website: null,
    phone: null,
    hours: [],
    mapsUrl: null,
    retrievedAt: "2026-12-27T10:00:00.000Z",
  };
  const context = {
    ...emptyContext,
    businessName: profile.title,
    confirmed: true,
    version: 1,
  };
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: async () => {} },
    });
    const state = window as typeof window & { __printCalls?: number };
    state.__printCalls = 0;
    Object.defineProperty(window, "print", {
      configurable: true,
      value: () => {
        state.__printCalls!++;
      },
    });
  });
  await page.route("**/api/session", (route) =>
    route.fulfill({
      json: {
        messages: [],
        context,
        availability: {
          chat: true,
          voice: false,
          provider: "Cloudflare Workers AI",
        },
      },
    }),
  );
  await page.route("**/api/google/status", (route) =>
    route.fulfill({
      json: {
        configured: false,
        connection: "demo",
        consent: "accepted",
        selectedProfile: profile,
      },
    }),
  );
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
    source: "demo",
    profile,
    generatedAt: "2026-12-27T10:05:00.000Z",
    coverage: { reviews: 1, photosAvailable: 0, photosAnalyzed: 0 },
    reviews: [
      {
        id: "review-1",
        rating: 5,
        text: "Friendly staff and fresh fruit.",
        date: "2026-12-01",
      },
    ],
    photos: [],
    sections: Object.fromEntries(
      keys.map((key) => [
        key,
        [{ text: `${key} sample finding.`, evidence: ["profile"] }],
      ]),
    ),
  };
  await page.route("**/api/analysis", (route) =>
    route.fulfill({
      json: { status: "complete", stage: null, report },
    }),
  );
  await page.goto("/workspace?view=report");
  await expect(
    page.getByRole("heading", { name: profile.title, level: 1 }),
  ).toBeVisible();
  await expect(page.locator('section[id^="report-"]')).toHaveCount(8);
  await expect(page.getByText(/100 assessed · readiness/)).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Top problems", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Top next actions", exact: true }),
  ).toBeVisible();
  await expect(
    page
      .locator("details")
      .filter({
        has: page.getByRole("heading", { name: "Demo evidence", exact: true }),
      }),
  ).not.toHaveAttribute("open");
  await page.getByRole("button", { name: "Copy reply", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Copied", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "Profile", exact: true })
    .first()
    .click();
  await expect(page.locator("#evidence-profile")).toBeInViewport();
  await page
    .locator("#evidence-profile")
    .getByRole("link", { name: "Back to finding" })
    .click();
  await expect(page.locator("#finding-top-problems-0")).toBeFocused();
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze()
    ).violations,
  ).toEqual([]);

  await page.getByRole("button", { name: "Print or save as PDF" }).click();
  expect(
    await page.evaluate(
      () => (window as typeof window & { __printCalls?: number }).__printCalls,
    ),
  ).toBe(1);
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".workspace-nav")).toBeHidden();
  await expect(
    page.getByRole("button", { name: "Print or save as PDF" }),
  ).toBeHidden();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("live report retains Google provenance and discloses partial review and photo coverage", async ({
  page,
}) => {
  const profile = {
    source: "google",
    accountName: "accounts/1",
    name: "locations/10",
    title: "Synthetic authorized shop",
    address: "Example district",
    category: "Shop",
    description: "Synthetic profile for browser verification",
    website: null,
    phone: null,
    hours: [],
    mapsUrl: null,
    retrievedAt: "2026-12-27T10:00:00.000Z",
  };
  const context = {
    ...emptyContext,
    businessName: profile.title,
    confirmed: true,
    version: 1,
  };
  await page.route("**/api/session", (route) =>
    route.fulfill({
      json: {
        messages: [],
        context,
        availability: {
          chat: true,
          voice: false,
          provider: "Cloudflare Workers AI",
        },
      },
    }),
  );
  await page.route("**/api/google/status", (route) =>
    route.fulfill({
      json: {
        configured: true,
        connection: "connected",
        consent: "accepted",
        selectedProfile: profile,
      },
    }),
  );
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
  await page.route(
    "https://lh3.googleusercontent.com/synthetic-photo",
    (route) =>
      route.fulfill({
        contentType: "image/png",
        body: Buffer.from(
          "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aXYsAAAAASUVORK5CYII=",
          "base64",
        ),
      }),
  );
  const report = {
    source: "google",
    profile,
    generatedAt: "2026-12-27T10:05:00.000Z",
    coverage: {
      reviews: 1,
      photosAvailable: 2,
      photosAnalyzed: 1,
      reviewsComplete: false,
      mediaComplete: false,
      warnings: ["Some review and photo data could not be retrieved."],
      collectedAt: "2026-12-27T10:00:00.000Z",
    },
    reviews: [
      {
        id: "review-1",
        rating: 4,
        text: "Helpful staff, pickup instructions unclear.",
        date: "2026-12-01",
      },
    ],
    photos: [
      {
        id: "photo-1",
        caption: "Synthetic Google photo",
        url: "https://lh3.googleusercontent.com/synthetic-photo",
      },
      {
        id: "photo-2",
        caption: "Unavailable unsafe URL",
        url: "https://example.invalid/untrusted",
      },
    ],
    sections: Object.fromEntries(
      keys.map((key) => [
        key,
        [{ text: `${key} evidence finding.`, evidence: ["profile"] }],
      ]),
    ),
  };
  await page.route("**/api/analysis", (route) =>
    route.fulfill({ json: { status: "complete", stage: null, report } }),
  );
  await page.goto("/workspace?view=report");
  await expect(
    page.getByRole("heading", { name: profile.title, level: 1 }),
  ).toBeVisible();
  await expect(page.locator('section[id^="report-"]')).toHaveCount(8);
  await expect(
    page.getByText("Fictional demo data", { exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByText("Helpful staff, pickup instructions unclear.", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Print or save as PDF" }),
  ).toBeVisible();
  await expect(
    page.getByRole("img", { name: "Synthetic Google photo" }),
  ).toBeVisible();
  await expect(
    page.getByRole("img", { name: "Unavailable unsafe URL" }),
  ).toHaveCount(0);
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze()
    ).violations,
  ).toEqual([]);
});
