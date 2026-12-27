import { test, expect } from "@playwright/test";
import { emptyContext } from "./chat-fixtures";
const id = "11111111-1111-4111-8111-111111111111";
const profile = {
  source: "demo",
  accountName: "accounts/1",
  name: "locations/1",
  title: "Synthetic Orchard",
  address: "Demo district",
  category: "Shop",
  description: "A fictional shop",
  website: null,
  phone: null,
  hours: [],
  mapsUrl: null,
  retrievedAt: "2026-12-27T10:00:00Z",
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
const saved = {
  id,
  source: "demo",
  profile,
  generatedAt: "2026-12-27T10:05:00Z",
  coverage: { reviews: 0, photosAvailable: 0, photosAnalyzed: 0 },
  reviews: [],
  photos: [],
  sections: Object.fromEntries(
    keys.map((key) => [
      key,
      [{ text: `${key} synthetic finding`, evidence: ["profile"] }],
    ]),
  ),
};
test("saved report can open without a current profile, download PDF and delete", async ({
  page,
}) => {
  await page.route("**/api/session", (route) =>
    route.fulfill({
      json: {
        messages: [],
        context: emptyContext,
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
        connection: "disconnected",
        consent: "not_decided",
        selectedProfile: null,
      },
    }),
  );
  await page.route("**/api/analysis", (route) =>
    route.fulfill({ json: { status: "idle", stage: null, report: null } }),
  );
  let removed = false;
  const item = {
    id,
    source: "demo",
    title: profile.title,
    accountName: profile.accountName,
    locationName: profile.name,
    generatedAt: saved.generatedAt,
  };
  await page.route("**/api/analysis/history?*", (route) =>
    route.fulfill({
      json: {
        reports: removed ? [] : [item],
        businesses: removed
          ? []
          : [
              {
                ...item,
                key: JSON.stringify([
                  "demo",
                  profile.accountName,
                  profile.name,
                ]),
                reportCount: 1,
                latestGeneratedAt: saved.generatedAt,
                latestReportId: id,
              },
            ],
        total: removed ? 0 : 1,
        offset: 0,
        limit: 20,
      },
    }),
  );
  await page.route(`**/api/analysis/history/${id}`, (route) => {
    if (route.request().method() === "DELETE") {
      removed = true;
      return route.fulfill({ json: { deleted: true } });
    }
    return route.fulfill({ json: { report: saved } });
  });
  await page.route("**/api/analysis/pdf?*", (route) =>
    route.fulfill({
      body: "%PDF-1.7 synthetic",
      contentType: "application/pdf",
    }),
  );
  await page.goto("/workspace?view=saved");
  await expect(
    page.getByRole("region", { name: "Business dashboard" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Open report", exact: true }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: profile.title }),
  ).toBeVisible();
  await expect(page.getByText(/100 assessed · readiness/)).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF", exact: true }).click();
  expect((await download).suggestedFilename()).toBe(
    "branvidia-business-report.pdf",
  );
  await page.goto("/workspace?view=saved");
  await page.getByText("Report versions (1)", { exact: true }).click();
  page.once("dialog", (dialog) => dialog.accept());
  await page
    .getByRole("button", { name: `Delete ${profile.title} report` })
    .click();
  await expect(
    page.getByRole("heading", { level: 2, name: profile.title }),
  ).toHaveCount(0);
});
