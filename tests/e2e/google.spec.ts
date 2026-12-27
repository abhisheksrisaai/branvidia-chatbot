import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import type { GoogleProfile, GoogleStatus } from "../../src/contracts/google";
import { emptyContext, syntheticContext } from "./chat-fixtures";

/** Synthetic transport only. These cases do not prove live Google authorization. */
const profile: GoogleProfile = {
  name: "locations/202",
  accountName: "accounts/101",
  title: "Synthetic Orchard Central",
  address: "12 Example Road, Bengaluru",
  category: "Fruit shop",
  description: "Seasonal fruit boxes for local families.",
  website: "https://example.com/orchard",
  phone: "+91 80000 00000",
  hours: ["MONDAY 09:00–18:00"],
  mapsUrl: "https://maps.google.com/?cid=202",
  source: "google",
  retrievedAt: "2026-12-27T00:00:00.000Z",
};

async function syntheticGoogle(
  page: Page,
  options: {
    configured?: boolean;
    confirmed?: boolean;
    connection?: GoogleStatus["connection"];
    noLocations?: boolean;
    partial?: boolean;
    accountsError?: boolean;
    issue?: GoogleStatus["issue"];
  } = {},
) {
  let status: GoogleStatus = {
    configured: options.configured ?? true,
    connection: options.connection ?? "disconnected",
    consent: "not_decided",
    selectedProfile: null,
    ...(options.issue ? { issue: options.issue } : {}),
  };
  const calls: { path: string; method: string; body: unknown }[] = [];
  await page.route("**/api/session", (route) =>
    route.fulfill({
      json: {
        messages: [],
        context: options.confirmed === false ? emptyContext : { ...syntheticContext, confirmed: true },
        availability: { chat: true, provider: "Cloudflare Workers AI" },
      },
    }),
  );
  await page.route("https://accounts.google.com/**", (route) => {
    // Simulate only the external redirect boundary. No real Google credentials are used.
    calls.push({ path: "synthetic-external-authorization", method: "GET", body: null });
    status = { ...status, connection: "connected", consent: "accepted" };
    return route.fulfill({ status: 302, headers: { Location: "http://127.0.0.1:3100/workspace?google=connected" } });
  });
  await page.route("**/api/google/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.split("/").at(-1)!;
    const body = request.method() === "POST" ? request.postDataJSON() : null;
    calls.push({ path, method: request.method(), body });
    if (path === "status") return route.fulfill({ json: status });
    if (path === "start") {
      return route.fulfill({ json: { authorizationUrl: "https://accounts.google.com/o/oauth2/v2/auth?client_id=synthetic-test-client" } });
    }
    if (path === "demo") {
      status = { ...status, connection: "demo", selectedProfile: null };
      return route.fulfill({ json: status });
    }
    if (path === "decline") {
      status = { ...status, consent: "declined" };
      return route.fulfill({ json: status });
    }
    if (path === "disconnect") {
      status = { ...status, connection: "disconnected", consent: "not_decided", selectedProfile: null };
      return route.fulfill({ json: status });
    }
    if (path === "accounts") {
      if (options.accountsError) return route.fulfill({ status: 403, json: { error: { code: "GOOGLE_API_DENIED", message: "Google Business Profile access is unavailable. Check API approval and permissions." } } });
      return route.fulfill({ json: { accounts: [{ name: "accounts/101", displayName: "Synthetic account", type: "LOCATION_GROUP" }], complete: !options.partial } });
    }
    if (path === "locations") return route.fulfill({ json: { locations: options.noLocations ? [] : [{ name: profile.name, title: profile.title, address: profile.address }], complete: !options.partial } });
    if (path === "select") {
      const selected: GoogleProfile = { ...profile, source: status.connection === "demo" ? "demo" : "google" };
      status = { ...status, selectedProfile: selected };
      return route.fulfill({ json: { profile: selected } });
    }
    return route.fulfill({ status: 404, json: { error: { code: "TEST_ROUTE_NOT_DEFINED", message: "Unexpected synthetic route" } } });
  });
  return calls;
}

async function openBusiness(page: Page, query = "") {
  await page.goto(`/workspace${query}`);
  await page.getByRole("button", { name: "Your business", exact: true }).click();
}

test("Google disclosure is optional, accurately explains broad permission, and can be cancelled without authorization", async ({ page }) => {
  const calls = await syntheticGoogle(page);
  await openBusiness(page);
  const trigger = page.getByRole("button", { name: "About connecting Google", exact: false });
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "Your Google connection" });
  await expect(dialog).toContainText("business.manage");
  await expect(dialog).toContainText(/read|retriev/i);
  await expect(dialog.getByRole("button", { name: "Continue to Google", exact: true })).toBeDisabled();
  expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze()).violations).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  expect(calls.filter((call) => call.path === "start")).toHaveLength(0);
  await page.getByRole("button", { name: "Continue without Google", exact: true }).click();
  await expect(page.getByText("You can keep chatting without connecting Google.", { exact: true }).first()).toBeVisible();
  expect(calls.filter((call) => call.path === "decline")).toHaveLength(1);
});

test("missing Google setup blocks authorization and leaves ordinary chat available", async ({ page }) => {
  const calls = await syntheticGoogle(page, { configured: false });
  await openBusiness(page);
  await page.getByRole("button", { name: /About connecting Google/ }).click();
  const dialog = page.getByRole("dialog", { name: "Your Google connection" });
  await expect(dialog).toContainText("Google connection needs setup");
  await expect(dialog.getByRole("button", { name: "Continue to Google", exact: true })).toBeDisabled();
  await dialog.getByRole("button", { name: "Keep chatting without Google", exact: true }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole("button", { name: "Conversation", exact: true }).click();
  await page.getByRole("textbox", { name: "Message the Branvidia assistant" }).fill("Tell me about Branvidia");
  await expect(page.getByRole("button", { name: "Send message", exact: true })).toBeEnabled();
  expect(calls.filter((call) => call.path === "start")).toHaveLength(0);
});

test("unconfirmed business cannot authorize Google", async ({ page }) => {
  const calls = await syntheticGoogle(page, { confirmed: false });
  await openBusiness(page);
  await page.getByRole("button", { name: /About connecting Google/ }).click();
  const dialog = page.getByRole("dialog", { name: "Your Google connection" });
  await expect(dialog.getByRole("button", { name: "Continue to Google", exact: true })).toBeDisabled();
  await expect(dialog.getByRole("button", { name: "Use demo profile", exact: true })).toBeDisabled();
  expect(calls.filter((call) => call.path === "start")).toHaveLength(0);
});

test("synthetic authorization returns to conversation, selects accessible account/profile, previews supplied Google data and disconnects", async ({ page }, testInfo) => {
  const calls = await syntheticGoogle(page);
  await openBusiness(page);
  await page.getByRole("button", { name: /About connecting Google/ }).click();
  const dialog = page.getByRole("dialog", { name: "Your Google connection" });
  await dialog.getByRole("checkbox", { name: "I agree to connect my Google account for profile retrieval." }).check();
  await dialog.getByRole("button", { name: "Continue to Google", exact: true }).click();
  await expect.poll(() => calls.filter((call) => call.path === "synthetic-external-authorization").length).toBe(1);
  await expect(page).toHaveURL(/\/workspace/);
  await page.getByRole("button", { name: "Your business", exact: true }).click();
  const connected = page.getByRole("region", { name: "Google Business Profile connection", exact: true });
  await expect(connected.getByText("Google authorization returned. Choose a Business Profile to continue.", { exact: true })).toBeVisible();
  await connected.getByLabel("Google business account", { exact: true }).selectOption("accounts/101");
  await connected.getByLabel("Business Profile", { exact: true }).selectOption("locations/202");
  await connected.getByRole("button", { name: "Use this Business Profile", exact: true }).click();
  await expect(connected.getByRole("region", { name: "Profile details from Google" })).toBeVisible();
  await expect(connected).toContainText(profile.title);
  await expect(connected).toContainText(profile.address);
  await expect(connected).toContainText("Live Google data");
  await expect(connected).toContainText(profile.description!);
  expect(calls.find((call) => call.path === "start")?.body).toEqual({ consent: true, contextVersion: 1 });
  expect(calls.find((call) => call.path === "select")?.body).toEqual({ accountName: "accounts/101", locationName: "locations/202" });
  expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze()).violations).toEqual([]);
  await page.screenshot({ path: `docs/verification/phase-3-synthetic-${testInfo.project.name}-profile.png`, fullPage: true });
  await connected.getByRole("button", { name: "Disconnect Google", exact: true }).click();
  await expect(connected.getByRole("region", { name: "Profile details from Google" })).toHaveCount(0);
  expect(calls.filter((call) => call.path === "disconnect")).toHaveLength(1);
});

test("empty profiles and bounded partial lists are explained without invented profile data", async ({ page }) => {
  await syntheticGoogle(page, { connection: "connected", noLocations: true, partial: true });
  await openBusiness(page);
  const dialog = page.getByRole("region", { name: "Google Business Profile connection", exact: true });
  await dialog.getByLabel("Google business account", { exact: true }).selectOption("accounts/101");
  await expect(dialog).toContainText("No Business Profiles were returned for this account.");
  await expect(dialog).toContainText(/Only part of/);
  await expect(dialog.getByRole("button", { name: "Use this Business Profile", exact: true })).toBeDisabled();
  await expect(dialog.getByRole("region", { name: "Profile details from Google" })).toHaveCount(0);
});

test("API approval denial is recoverable and does not masquerade as a selected profile", async ({ page }) => {
  await syntheticGoogle(page, { connection: "connected", accountsError: true });
  await openBusiness(page);
  const dialog = page.getByRole("region", { name: "Google Business Profile connection", exact: true });
  await expect(dialog.getByRole("alert", { name: "Google connection error" })).toContainText("approval");
  await expect(dialog.getByRole("region", { name: "Profile details from Google" })).toHaveCount(0);
  await expect(dialog.getByRole("button", { name: "Refresh Google profiles", exact: true })).toBeEnabled();
});

test("cancelled OAuth returns safely and expired authorization offers reconnect", async ({ page }) => {
  await syntheticGoogle(page, { connection: "reconnect_required", issue: { code: "GOOGLE_RECONNECT_REQUIRED", message: "Your Google authorization expired. Reconnect to continue." } });
  await openBusiness(page, "?google=cancelled");
  await page.getByRole("button", { name: /About connecting Google/ }).click();
  const dialog = page.getByRole("dialog", { name: "Your Google connection" });
  await expect(dialog).toContainText(/expired|cancel/i);
  await expect(dialog.getByRole("button", { name: "Continue to Google", exact: true })).toBeDisabled();
  await expect(dialog.getByRole("checkbox", { name: "I agree to connect my Google account for profile retrieval." })).not.toBeChecked();
});

test("explicit demo choice works without Google credentials and keeps fictional source labels", async ({ page }) => {
  const calls = await syntheticGoogle(page, { configured: false });
  await openBusiness(page);
  const connection = page.getByRole("region", { name: "Google Business Profile connection", exact: true });
  await connection.getByRole("button", { name: "Use demo profile", exact: true }).click();
  await expect(connection).toContainText("Fictional demo data");
  await expect(connection).toContainText("No Google authorization");
  await connection.getByLabel("Demo business account", { exact: true }).selectOption("accounts/101");
  await connection.getByLabel("Demo Business Profile", { exact: true }).selectOption("locations/202");
  await connection.getByRole("button", { name: "Use this demo profile", exact: true }).click();
  await expect(connection.getByRole("region", { name: "Demo profile details", exact: true })).toBeVisible();
  await expect(connection).toContainText(profile.title);
  await expect(connection).not.toContainText("Live Google data");
  expect(calls.filter((call) => call.path === "demo")).toHaveLength(1);
  expect(calls.find((call) => call.path === "demo")?.body).toEqual({ contextVersion: 1 });
  expect(calls.filter((call) => ["start", "synthetic-external-authorization"].includes(call.path))).toHaveLength(0);
  await connection.getByRole("button", { name: "Exit demo", exact: true }).click();
  await expect(connection.getByRole("region", { name: "Demo profile details", exact: true })).toHaveCount(0);
  await expect(connection).not.toContainText("Live Google data");
});

test("production demo routes retrieve a labelled fictional profile after real customer confirmation without OAuth", async ({ page }, testInfo) => {
  const forbiddenRequests: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.hostname === "accounts.google.com" || url.pathname === "/api/google/start") forbiddenRequests.push(url.pathname);
  });
  await openBusiness(page);
  await page.getByRole("button", { name: "Review business details", exact: true }).click();
  const review = page.getByRole("dialog");
  for (const [label, value] of [
    ["Business name", "Synthetic Demo Journey"],
    ["Business category", "Local bakery"],
    ["Products or services", "Bread and pastries"],
    ["Target audience", "Local families"],
    ["Business goals", "More local enquiries"],
  ]) await review.getByRole("textbox", { name: label, exact: true }).fill(value);
  await review.getByRole("button", { name: "Confirm business details", exact: true }).click();
  await expect(review).toBeHidden();
  const connection = page.getByRole("region", { name: "Google Business Profile connection", exact: true });
  await connection.getByRole("button", { name: "Use demo profile", exact: true }).click();
  await expect(connection).toContainText("Fictional demo data");
  await expect(connection).toContainText("No Google authorization");
  await connection.getByLabel("Demo business account", { exact: true }).selectOption({ index: 1 });
  await connection.getByLabel("Demo Business Profile", { exact: true }).selectOption({ index: 1 });
  await connection.getByRole("button", { name: "Use this demo profile", exact: true }).click();
  const preview = connection.getByRole("region", { name: "Demo profile details", exact: true });
  await expect(preview).toBeVisible();
  await expect(preview).toContainText("Fictional demo data");
  await expect(connection).not.toContainText("Live Google data");
  const server = await page.request.get("/api/google/status");
  expect(server.ok()).toBe(true);
  const state = await server.json();
  expect(state.connection).toBe("demo");
  expect(state.selectedProfile.source).toBe("demo");
  expect(state.selectedProfile.title).toBeTruthy();
  expect(forbiddenRequests).toEqual([]);
  expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze()).violations).toEqual([]);
  await page.screenshot({ path: `docs/verification/phase-3-real-demo-${testInfo.project.name}-profile.png`, fullPage: true });
  await connection.getByRole("button", { name: "Exit demo", exact: true }).click();
  await expect(preview).toHaveCount(0);
  const after = await page.request.get("/api/google/status").then((response) => response.json());
  expect(after.connection).toBe("disconnected");
  expect(after.selectedProfile).toBeNull();
  expect(forbiddenRequests).toEqual([]);
});
