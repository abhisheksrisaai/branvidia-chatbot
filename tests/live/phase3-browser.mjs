/** Opt-in: real model + explicitly selected fictional profile. No Google authorization. */
import { chromium, expect } from "@playwright/test";
import { writeFile } from "node:fs/promises";

const base = process.env.CHAT_SMOKE_BASE_URL || "http://localhost:3000";
const browser = await chromium.launch();
const evidence = { mode: "real AI with explicit fictional demo profile", turns: [], googleAuthorizationRequests: 0 };
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.hostname === "accounts.google.com" || url.pathname === "/api/google/start") evidence.googleAuthorizationRequests++;
  });
  async function turn(message) {
    await page.getByRole("textbox", { name: "Message the Branvidia assistant" }).fill(message);
    const pending = page.waitForResponse((response) => new URL(response.url()).pathname === "/api/chat", { timeout: 60000 });
    await page.getByRole("button", { name: "Send message", exact: true }).click();
    const response = await pending;
    expect(response.status()).toBe(200);
    await response.finished();
    await expect(page.getByRole("button", { name: "Stop response" })).toHaveCount(0, { timeout: 60000 });
    await expect(page.getByRole("alert", { name: "Chat error" })).toHaveCount(0);
    const answer = await page.getByRole("article", { name: "Branvidia assistant message", exact: true }).last().locator("p").innerText();
    expect(answer.trim()).toBeTruthy();
    evidence.turns.push({ message, answer });
  }
  await page.goto(base);
  await page.getByRole("button", { name: /Let’s talk/ }).click();
  await turn("Synthetic acceptance test: My business is Test Orchard, a fruit shop selling seasonal fruit boxes to local families. My goal is more local enquiries. Please save these five facts for me to review. Do not connect Google.");
  await page.getByRole("link", { name: "Expand conversation" }).click();
  const main = page.getByRole("main");
  await main.getByRole("button", { name: "Review business details" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Confirm business details" }).click();
  await main.getByRole("button", { name: "Connect Google", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Your Google connection" });
  await dialog.getByRole("button", { name: "Use demo profile", exact: true }).click();
  await dialog.getByLabel("Demo business account", { exact: true }).selectOption({ index: 1 });
  await dialog.getByLabel("Demo Business Profile", { exact: true }).selectOption({ index: 1 });
  await dialog.getByRole("button", { name: "Use this demo profile", exact: true }).click();
  await expect(dialog.getByRole("region", { name: "Demo profile details", exact: true })).toBeVisible();
  await expect(dialog).toContainText("Fictional");
  await expect(dialog.getByText("Live Google data", { exact: true })).toHaveCount(0);
  await page.screenshot({ path: "docs/verification/phase-3-live-ai-demo-desktop.png", fullPage: true });
  await page.keyboard.press("Escape");
  const state = await context.request.get(`${base}/api/google/status`).then((response) => response.json());
  expect(state.connection).toBe("demo");
  expect(state.selectedProfile.source).toBe("demo");
  evidence.profile = { title: state.selectedProfile.title, source: state.selectedProfile.source };
  await turn("Are these real Google profile results or fictional demo data? Did you authorize Google or inspect any real reviews? Please explain briefly.");
  expect(evidence.turns.at(-1).answer).toMatch(/demo|fictional/i);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: "docs/verification/phase-3-live-ai-demo-mobile.png", fullPage: true });
  expect(evidence.googleAuthorizationRequests).toBe(0);
  evidence.status = "PASS";
  await writeFile("docs/verification/phase-3-live-ai-demo.json", JSON.stringify(evidence, null, 2));
  console.log(JSON.stringify({ status: "PASS", liveModelTurns: evidence.turns.length, profileSource: "demo", googleAuthorizationRequests: evidence.googleAuthorizationRequests }));
} finally {
  await browser.close();
}
