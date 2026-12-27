/** Explicit live model check: one real multimodal request using only fictional local demo data. */
import assert from "node:assert/strict";
import { chromium } from "@playwright/test";

const base = new URL(process.env.PHASE4_BASE_URL || "http://127.0.0.1:3100");
const initial = await fetch(new URL("/api/session", base));
assert.equal(initial.status, 200, "Start the production server before this check.");
const cookie = initial.headers.get("set-cookie")?.split(";")[0];
assert.ok(cookie, "Guest session cookie missing");

async function request(path, method = "GET", body) {
  const response = await fetch(new URL(path, base), {
    method,
    headers: {
      Cookie: cookie,
      ...(method === "POST" ? { Origin: base.origin, "Content-Type": "application/json" } : {}),
    },
    ...(method === "POST" ? { body: JSON.stringify(body ?? {}) } : {}),
    signal: AbortSignal.timeout(65000),
  });
  const result = await response.json().catch(() => null);
  assert.ok(response.ok, `${method} ${path} failed with ${response.status}: ${result?.error?.message || "request failed"}`);
  return result;
}

const context = {
  businessName: "Orchard Grove Market — fictional sample",
  category: "Fruit and vegetable shop",
  offer: "Seasonal fruit, vegetable baskets and weekly family produce boxes",
  audience: "Local families in the fictional sample district",
  goals: "Make pickup instructions easier to find",
};
const saved = await request("/api/business-context", "POST", { context, version: 0, confirmed: true });
assert.equal(saved.context.confirmed, true);
await request("/api/google/demo", "POST", { contextVersion: saved.context.version });
const accounts = await request("/api/google/accounts");
assert.equal(accounts.accounts[0].type, "DEMO");
const accountName = accounts.accounts[0].name;
const locations = await request(`/api/google/locations?accountName=${encodeURIComponent(accountName)}`);
const locationName = locations.locations[0].name;
const selected = await request("/api/google/select", "POST", { accountName, locationName });
assert.equal(selected.profile.source, "demo");

const started = await request("/api/analysis/start", "POST", {});
assert.equal(started.status, "running");
let state = started;
const deadline = Date.now() + 60000;
while (state.status === "running" && Date.now() < deadline) {
  await new Promise((resolve) => setTimeout(resolve, 1500));
  state = await request("/api/analysis");
}
assert.equal(state.status, "complete", `Analysis ended as ${state.status}: ${state.error || "timeout"}`);
const report = state.report;
assert.equal(report.source, "demo");
assert.equal(report.profile.source, "demo");
assert.equal(report.coverage.reviews, 5);
assert.equal(report.coverage.photosAnalyzed, 2);
const keys = ["businessOverview", "profileReview", "customerReviewInsights", "photoInsights", "problemsIdentified", "optimizationSuggestions", "suggestedReviewResponses", "suggestedNextSteps"];
assert.deepEqual(Object.keys(report.sections).sort(), [...keys].sort());
for (const key of keys) {
  assert.ok(report.sections[key].length, `${key} should contain at least one finding`);
  for (const item of report.sections[key]) {
    assert.ok(item.text.trim(), `${key} contains blank text`);
    assert.ok(item.evidence.length, `${key} contains unlinked evidence`);
    for (const id of item.evidence) assert.match(id, /^(profile|review-[1-5]|photo-[1-2])$/);
  }
}
for (const item of report.sections.photoInsights) assert.ok(item.evidence.some((id) => id.startsWith("photo-")));
for (const key of ["customerReviewInsights", "suggestedReviewResponses"])
  for (const item of report.sections[key]) assert.ok(item.evidence.some((id) => id.startsWith("review-")));
for (const item of report.sections.suggestedReviewResponses) {
  assert.equal(item.evidence.filter((id) => id.startsWith("review-")).length, 1);
  assert.doesNotMatch(item.text, /review-\d+/i, "Customer-facing draft must not expose internal evidence IDs");
  assert.doesNotMatch(item.text, /\b(?:we|i|our team)\s+(?:are|am|will|shall|have|has|plan|intend|promise|currently|already)\b|\b(?:we'll|i'll|we've|i've)\b/i, "Draft must not promise an unsupported action");
}

console.log(JSON.stringify({
  status: "PASS",
  scope: "Production API, explicit fictional demo selection and one real multimodal Workers AI inference; not live Google acceptance",
  profile: report.profile.title,
  reviews: report.coverage.reviews,
  demoIllustrationsSentToModel: report.coverage.photosAnalyzed,
  sectionCount: keys.length,
  findingTextForHumanReview: Object.fromEntries(keys.map((key) => [key, report.sections[key].map((finding) => ({ text: finding.text, evidence: finding.evidence }))])),
}, null, 2));

const [cookieName, ...cookieValueParts] = cookie.split("=");
const browser = await chromium.launch({ headless: true });
try {
  const browserContext = await browser.newContext();
  await browserContext.addCookies([{ name: cookieName, value: cookieValueParts.join("="), url: base.origin, httpOnly: true, sameSite: "Lax" }]);
  const page = await browserContext.newPage();
  await page.goto(new URL("/workspace?view=report", base).href, { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: report.profile.title, level: 1 }).waitFor({ state: "visible", timeout: 15000 });
  assert.equal(await page.locator('section[id^="report-"]').count(), 8, "Expected all report sections in the production UI");
  assert.equal(await page.getByText("Fictional demo data", { exact: true }).count(), 1);
  assert.equal(await page.getByText("No Google profile was accessed for this report.", { exact: false }).count(), 1);
  console.log("PASS: production browser rendered the selected demo report, all 8 sections and visible fictional-data disclosure.");
} finally {
  await browser.close();
}
