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
  await page.route("**/api/analysis", (route) =>
    route.fulfill({ json: { status: "idle", stage: null, report: null } }),
  );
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
        context:
          options.confirmed === false
            ? emptyContext
            : { ...syntheticContext, confirmed: true },
        availability: { chat: true, provider: "Cloudflare Workers AI" },
      },
    }),
  );
  await page.route("https://accounts.google.com/**", (route) => {
    // Simulate only the external redirect boundary. No real Google credentials are used.
    calls.push({
      path: "synthetic-external-authorization",
      method: "GET",
      body: null,
    });
    status = { ...status, connection: "connected", consent: "accepted" };
    return route.fulfill({
      status: 302,
      headers: { Location: "http://127.0.0.1:3100/workspace?google=connected" },
    });
  });
  await page.route("**/api/google/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.split("/").at(-1)!;
    const body = request.method() === "POST" ? request.postDataJSON() : null;
    calls.push({ path, method: request.method(), body });
    if (path === "status") return route.fulfill({ json: status });
    if (path === "start") {
      return route.fulfill({
        json: {
          authorizationUrl:
            "https://accounts.google.com/o/oauth2/v2/auth?client_id=synthetic-test-client",
        },
      });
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
      status = {
        ...status,
        connection: "disconnected",
        consent: "not_decided",
        selectedProfile: null,
      };
      return route.fulfill({ json: status });
    }
    if (path === "accounts") {
      if (options.accountsError)
        return route.fulfill({
          status: 403,
          json: {
            error: {
              code: "GOOGLE_API_DENIED",
              message:
                "Google Business Profile access is unavailable. Check API approval and permissions.",
            },
          },
        });
      return route.fulfill({
        json: {
          accounts: [
            {
              name: "accounts/101",
              displayName: "Synthetic account",
              type: "LOCATION_GROUP",
            },
          ],
          complete: !options.partial,
        },
      });
    }
    if (path === "locations")
      return route.fulfill({
        json: {
          locations: options.noLocations
            ? []
            : [
                {
                  name: profile.name,
                  title: profile.title,
                  address: profile.address,
                },
              ],
          complete: !options.partial,
        },
      });
    if (path === "select") {
      const selected: GoogleProfile = {
        ...profile,
        source: status.connection === "demo" ? "demo" : "google",
      };
      status = { ...status, selectedProfile: selected };
      return route.fulfill({ json: { profile: selected } });
    }
    return route.fulfill({
      status: 404,
      json: {
        error: {
          code: "TEST_ROUTE_NOT_DEFINED",
          message: "Unexpected synthetic route",
        },
      },
    });
  });
  return calls;
}

async function openBusiness(page: Page, query = "") {
  await page.goto(`/workspace${query}`);
  await page
    .getByRole("button", { name: "Your business", exact: true })
    .click();
}

async function choose(page: Page, source: "live" | "demo" = "demo") {
  await page
    .getByRole("button", {
      name: "Connect Google or explore demo",
      exact: true,
    })
    .click();
  const dialog = page.getByRole("dialog", { name: "Your Google connection" });
  await dialog
    .getByRole("radio", {
      name: source === "live" ? /Your real Google profile/ : /Demo data/,
    })
    .check();
  return dialog;
}
test("choice cards keep consent specific to live and Back returns focus", async ({
  page,
}) => {
  const calls = await syntheticGoogle(page);
  await openBusiness(page);
  const dialog = await choose(page, "live");
  await expect(dialog.getByRole("checkbox")).not.toBeChecked();
  await expect(
    dialog.getByRole("button", { name: "Continue", exact: true }),
  ).toBeDisabled();
  await expect(dialog).toContainText("broad permission");
  await expect(dialog).not.toContainText("business.manage");
  await dialog.getByRole("radio", { name: /Demo data/ }).check();
  await expect(dialog.getByRole("checkbox")).toHaveCount(0);
  await dialog.getByRole("button", { name: "Back", exact: true }).click();
  await dialog.getByRole("button", { name: "Back", exact: true }).click();
  await expect(
    page.getByRole("button", {
      name: "Connect Google or explore demo",
      exact: true,
    }),
  ).toBeFocused();
  expect(calls.some((c) => c.path === "start")).toBe(false);
});
test("missing setup explains disabled live Continue while chat stays available", async ({
  page,
}) => {
  await syntheticGoogle(page, { configured: false });
  await openBusiness(page);
  const dialog = await choose(page, "live");
  await expect(dialog).toContainText("isn't configured");
  await expect(
    dialog.getByRole("button", { name: "Continue", exact: true }),
  ).toBeDisabled();
});
test("unconfirmed business cannot continue live or demo", async ({ page }) => {
  const calls = await syntheticGoogle(page, { confirmed: false });
  await openBusiness(page);
  await page.evaluate(() =>
    window.dispatchEvent(new Event("branvidia:connect-google")),
  );
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("radio", { name: /Demo data/ }).check();
  await expect(
    dialog.getByRole("button", { name: "Continue", exact: true }),
  ).toBeDisabled();
  await expect(dialog).toContainText("Confirm your business details first");
  expect(calls.some((c) => c.path === "demo")).toBe(false);
});
test("live consent reaches external Google and exposes radio profile cards", async ({
  page,
}) => {
  const calls = await syntheticGoogle(page);
  await openBusiness(page);
  let dialog = await choose(page, "live");
  await dialog.getByRole("checkbox").check();
  await dialog.getByRole("button", { name: "Continue", exact: true }).click();
  await expect
    .poll(
      () =>
        calls.filter((c) => c.path === "synthetic-external-authorization")
          .length,
    )
    .toBe(1);
  await page
    .getByRole("button", {
      name: "Connect Google or explore demo",
      exact: true,
    })
    .click();
  dialog = page.getByRole("dialog");
  await dialog.getByRole("radio", { name: new RegExp(profile.title) }).check();
  await dialog
    .getByRole("button", { name: "Use this Business Profile", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Analyze profile", exact: true }),
  ).toBeVisible();
});
for (const options of [
  { noLocations: true },
  { partial: true },
  { accountsError: true },
])
  test(`profile feedback is actionable ${JSON.stringify(options)}`, async ({
    page,
  }) => {
    await syntheticGoogle(page, { connection: "connected", ...options });
    await openBusiness(page);
    await page
      .getByRole("button", {
        name: "Connect Google or explore demo",
        exact: true,
      })
      .click();
    const dialog = page.getByRole("dialog");
    if (options.noLocations)
      await expect(dialog).toContainText("No Business Profiles");
    if (options.partial) await expect(dialog).toContainText("Only part");
    if (options.accountsError) {
      await expect(dialog).toContainText("couldn't load");
      await expect(
        dialog.getByText("Technical details", { exact: true }),
      ).toBeVisible();
    }
  });
test("reconnect state never claims a selected profile", async ({ page }) => {
  await syntheticGoogle(page, {
    connection: "reconnect_required",
    issue: {
      code: "GOOGLE_RECONNECT_REQUIRED",
      message: "Authorization expired",
    },
  });
  await openBusiness(page);
  await expect(
    page.getByText("Reconnect needed", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: "Connect Google or explore demo",
      exact: true,
    }),
  ).toBeVisible();
});
test("explicit demo choice sends no Google authorization", async ({ page }) => {
  const calls = await syntheticGoogle(page);
  await openBusiness(page);
  const dialog = await choose(page);
  await dialog.getByRole("button", { name: "Continue", exact: true }).click();
  await dialog.getByRole("radio", { name: new RegExp(profile.title) }).check();
  await dialog
    .getByRole("button", { name: "Use this demo profile", exact: true })
    .click();
  expect(calls.some((c) => c.path === "start")).toBe(false);
  await expect(
    page.getByRole("button", { name: "Analyze profile", exact: true }),
  ).toBeVisible();
});
test("radio profile cards are keyboard operable without account select", async ({
  page,
}) => {
  await syntheticGoogle(page, { connection: "connected" });
  await openBusiness(page);
  await page
    .getByRole("button", {
      name: "Connect Google or explore demo",
      exact: true,
    })
    .click();
  const radio = page.getByRole("radio", { name: new RegExp(profile.title) });
  await radio.focus();
  await page.keyboard.press("Space");
  await expect(radio).toBeChecked();
  await expect(page.getByRole("combobox")).toHaveCount(0);
});
test("real demo API path keeps fictional source with explicit confirmation", async ({
  page,
}) => {
  await openBusiness(page);
  await page
    .getByRole("button", { name: "Review & confirm details", exact: true })
    .click();
  const review = page.getByRole("dialog");
  for (const [label, value] of [
    ["Business name", "Synthetic demo"],
    ["Business category", "Shop"],
    ["Products or services", "Fruit"],
    ["Target audience", "Families"],
    ["Business goals", "Enquiries"],
  ])
    await review.getByRole("textbox", { name: label, exact: true }).fill(value);
  await review
    .getByRole("button", { name: "Confirm business details", exact: true })
    .click();
  const dialog = await choose(page);
  await dialog.getByRole("button", { name: "Continue", exact: true }).click();
  await dialog.getByRole("radio").first().check();
  await dialog
    .getByRole("button", { name: "Use this demo profile", exact: true })
    .click();
  const state = await page.request
    .get("/api/google/status")
    .then((r) => r.json());
  expect(state.connection).toBe("demo");
  expect(state.selectedProfile.source).toBe("demo");
  expect(
    (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze())
      .violations,
  ).toEqual([]);
});
