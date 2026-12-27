/** Fresh-browser walkthrough with synthetic business facts and real configured AI. */
import { chromium, expect } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
const base = process.env.UX_BASE_URL || "http://127.0.0.1:3101";
const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  permissions: ["clipboard-read", "clipboard-write"],
});
const page = await context.newPage();
await mkdir("docs/verification/ux", { recursive: true });
async function shot(name) {
  for (const [size, width, height] of [
    ["desktop", 1440, 1000],
    ["mobile", 390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await page.screenshot({
      path: `docs/verification/ux/${size}-${name}.png`,
      fullPage: true,
    });
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
}
async function post(path, body = {}) {
  const r = await context.request.post(base + path, {
    headers: { Origin: new URL(base).origin },
    data: body,
  });
  if (!r.ok()) throw Error(`${path}: ${r.status()}`);
  return r.json();
}
try {
  await page.goto(base);
  await shot("homepage");
  await page
    .getByRole("link", { name: "Explore your business", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Review & confirm details", exact: true })
    .click();
  const review = page.getByRole("dialog");
  await review
    .getByRole("button", { name: "Confirm business details", exact: true })
    .click();
  await expect(
    review.getByLabel("Business name", { exact: true }),
  ).toHaveAttribute("aria-invalid", "true");
  await shot("validation");
  await review
    .getByRole("button", { name: "Close dialog", exact: true })
    .click();
  const input = page.getByRole("textbox", {
    name: "Message the Branvidia assistant",
  });
  await input.fill(
    "I run a fruit shop. Can you help improve my online presence?",
  );
  await page.getByRole("button", { name: "Send message", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Stop response", exact: true }),
  ).toHaveCount(0, { timeout: 60000 });
  await shot("intake");
  await page
    .getByRole("button", { name: "Review & confirm details", exact: true })
    .click();
  for (const [label, value] of [
    ["Business name", "Synthetic Orchard QA"],
    ["Business category", "Fruit shop"],
    ["Products or services", "Fruit boxes"],
    ["Target audience", "Local families"],
    ["Business goals", "Improve pickup directions"],
  ])
    await review.getByRole("textbox", { name: label, exact: true }).fill(value);
  await review
    .getByRole("button", { name: "Confirm business details", exact: true })
    .click();
  await page
    .getByRole("button", {
      name: "Connect Google or explore demo",
      exact: true,
    })
    .click();
  const dialog = page.getByRole("dialog");
  await shot("connect-choice");
  await dialog.getByRole("radio", { name: /Demo data/ }).check();
  await dialog.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(dialog.getByRole("radio").first()).toBeVisible();
  await shot("profile-cards");
  await dialog.getByRole("radio").first().check();
  await dialog
    .getByRole("button", { name: "Use this demo profile", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Analyze profile", exact: true })
    .click();
  await shot("analysis");
  await page.getByRole("button", { name: "Conversation", exact: true }).click();
  await expect(page.getByLabel("Report ready", { exact: true })).toBeVisible({
    timeout: 150000,
  });
  await shot("ready-away");
  await page.getByRole("button", { name: "View report", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Optimization summary", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Copy reply", exact: true })
    .first()
    .click();
  await expect(
    page.getByRole("button", { name: "Copied", exact: true }),
  ).toBeVisible();
  await shot("report");
  const pdf = await context.request.get(base + "/api/analysis/pdf");
  if (
    !pdf.ok() ||
    !(await pdf.body()).subarray(0, 5).equals(Buffer.from("%PDF-"))
  )
    throw Error("PDF invalid");
  const accounts = await context.request
    .get(base + "/api/google/accounts")
    .then((r) => r.json());
  const accountName = accounts.accounts[0].name;
  const locations = await context.request
    .get(
      base +
        "/api/google/locations?accountName=" +
        encodeURIComponent(accountName),
    )
    .then((r) => r.json());
  if (locations.locations.length < 2) throw Error("Two demo profiles required");
  await post("/api/google/select", {
    accountName,
    locationName: locations.locations[1].name,
  });
  await post("/api/analysis/start");
  for (let i = 0; i < 150; i++) {
    const state = await context.request
      .get(base + "/api/analysis")
      .then((r) => r.json());
    if (state.status === "complete") break;
    if (state.status !== "running")
      throw Error(state.error || "analysis failed");
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  await page.reload();
  await page.getByRole("button", { name: "Saved", exact: true }).click();
  await expect(page.getByRole("heading", { level: 2 })).toHaveCount(2);
  await shot("saved");
  await writeFile(
    "docs/verification/ux/live-walkthrough.json",
    JSON.stringify(
      {
        status: "PASS",
        realChat: true,
        realDemoAnalyses: 2,
        validation: true,
        readyWhileAway: true,
        copyReply: true,
        pdf: true,
        savedBusinesses: 2,
        physicalKeyboard: false,
        liveGoogleAuthorization: false,
      },
      null,
      2,
    ),
  );
  console.log(
    "PASS fresh browser + real AI demo journey, two businesses and PDF",
  );
} finally {
  await browser.close();
}
