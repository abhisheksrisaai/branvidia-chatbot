import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import {
  emptyContext,
  mockReply,
  mockSession,
  syntheticContext,
  sse,
} from "./chat-fixtures";

const inputName = "Message the Branvidia assistant";

test.beforeEach(async ({ page }) => {
  await page.route("**/api/google/status", (route) => route.fulfill({ json: {
    configured: false,
    connection: "disconnected",
    consent: "not_decided",
    selectedProfile: null,
  } }));
  await page.route("**/api/google/decline", (route) => route.fulfill({ json: {
    configured: false,
    connection: "disconnected",
    consent: "declined",
    selectedProfile: null,
  } }));
});

test("website starts real chat UI directly and expansion preserves messages and draft", async ({
  page,
}, testInfo) => {
  await mockSession(page, true);
  const requests = await mockReply(
    page,
    "Thanks. I understand Test Orchard sells fruit boxes to local families. Is that business summary correct?",
  );
  await page.goto("/");
  await page.getByRole("button", { name: /Let’s talk/ }).click();
  const dialog = page.getByRole("dialog");
  const input = dialog.getByRole("textbox", { name: inputName });
  await expect(input).toBeVisible();
  await input.fill(
    "My business is Test Orchard, a fruit shop selling fruit boxes to local families. I want more local enquiries.",
  );
  await input.press("Enter");
  await expect(
    dialog.getByText(/Thanks. I understand Test Orchard/),
  ).toBeVisible();
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze()
    ).violations,
  ).toEqual([]);
  await page.screenshot({
    path: `docs/verification/phase-2-synthetic-${testInfo.project.name}-widget.png`,
    fullPage: true,
  });
  expect(requests).toHaveLength(1);
  expect(requests[0].message).toContain("Test Orchard");
  expect(requests[0].requestId).toBeTruthy();
  await input.fill("A draft to keep after expanding");
  await dialog.getByRole("link", { name: "Expand conversation" }).click();
  await expect(page).toHaveURL("/workspace");
  await expect(
    page.getByText(/Thanks. I understand Test Orchard/),
  ).toBeVisible();
  await expect(page.getByRole("textbox", { name: inputName })).toHaveValue(
    "A draft to keep after expanding",
  );
  await page
    .getByRole("button", { name: "Your business", exact: true })
    .click();
  await expect(page.getByText("Test Orchard", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Conversation", exact: true }).click();
  await expect(page.getByRole("textbox", { name: inputName })).toHaveValue(
    "A draft to keep after expanding",
  );
});

test("customer reviews and corrects all business fields before confirming; Google stays optional", async ({
  page,
}, testInfo) => {
  await mockSession(page, true);
  await mockReply(page, "Please review and confirm the business details.");
  let confirmedBody: Record<string, unknown> | undefined;
  await page.route("**/api/business-context", async (route) => {
    confirmedBody = route.request().postDataJSON();
    const submitted = confirmedBody?.context as typeof emptyContext;
    await route.fulfill({
      json: { context: { ...submitted, confirmed: true, version: 2 } },
    });
  });
  await page.goto("/workspace");
  await page
    .getByRole("textbox", { name: inputName })
    .fill("Here are my five business details.");
  await page.getByRole("button", { name: "Send message", exact: true }).click();
  await expect(
    page.getByText("Please review and confirm the business details."),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Your business", exact: true })
    .click();
  await page.getByRole("button", { name: "Review business details" }).click();
  const dialog = page.getByRole("dialog");
  await dialog
    .getByRole("textbox", { name: "Business name", exact: true })
    .fill("Test Orchard Co");
  await dialog
    .getByRole("textbox", { name: "Business category", exact: true })
    .fill("Local fruit shop");
  await dialog
    .getByRole("textbox", { name: "Products or services", exact: true })
    .fill("Seasonal fruit boxes");
  await dialog
    .getByRole("textbox", { name: "Target audience", exact: true })
    .fill("Neighbourhood families");
  await dialog
    .getByRole("textbox", { name: "Business goals", exact: true })
    .fill("More local enquiries");
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze()
    ).violations,
  ).toEqual([]);
  await dialog
    .getByRole("button", { name: "Confirm business details" })
    .click();
  await expect(dialog).toBeHidden();
  await expect(
    page.getByText("Test Orchard Co", { exact: true }),
  ).toBeVisible();
  expect(confirmedBody?.confirmed).toBe(true);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: `docs/verification/phase-2-synthetic-${testInfo.project.name}-confirmed-business.png`,
    fullPage: true,
  });
  await expect(page.getByRole("button", { name: "Connect Google or explore demo", exact: true })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Conversation", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Conversation", exact: true }).click();
  await page
    .getByRole("textbox", { name: inputName })
    .fill("Tell me about Branvidia services");
  await expect(
    page.getByRole("button", { name: "Send message", exact: true }),
  ).toBeEnabled();
});

test("provider failure is recoverable and retry does not invent an answer", async ({
  page,
}) => {
  await mockSession(page, true);
  let attempts = 0;
  await page.route("**/api/chat", async (route) => {
    attempts++;
    if (attempts === 1) {
      await route.fulfill({
        status: 503,
        json: {
          error: {
            code: "PROVIDER_UNAVAILABLE",
            message: "The AI service is unavailable. Please try again.",
          },
        },
      });
    } else
      await route.fulfill({
        contentType: "text/event-stream",
        body: sse([
          {
            type: "text",
            text: "Branvidia offers managed AI software, custom agents, and creative services.",
          },
          { type: "done" },
        ]),
      });
  });
  await page.goto("/workspace");
  await page
    .getByRole("textbox", { name: inputName })
    .fill("What does Branvidia offer?");
  await page.getByRole("button", { name: "Send message", exact: true }).click();
  await expect(page.getByRole("alert", { name: "Chat error" })).toContainText(
    /unavailable|try again/i,
  );
  await expect(
    page.getByText(
      "Branvidia offers managed AI software, custom agents, and creative services.",
    ),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Retry response" }).click();
  await expect(
    page.getByText(
      "Branvidia offers managed AI software, custom agents, and creative services.",
    ),
  ).toBeVisible();
  expect(attempts).toBe(2);
});

test("slow response can be stopped and composer recovers without duplicate sends", async ({
  page,
}) => {
  await mockSession(page, true);
  let requests = 0;
  let release: () => void = () => {};
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/chat", async (route) => {
    requests++;
    await pending;
    await route
      .fulfill({
        contentType: "text/event-stream",
        body: sse([{ type: "done" }]),
      })
      .catch(() => {});
  });
  await page.goto("/workspace");
  await page
    .getByRole("textbox", { name: inputName })
    .fill("Help me understand my business needs.");
  await page.getByRole("button", { name: "Send message", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Stop response" }),
  ).toBeVisible();
  await expect.poll(() => requests).toBe(1);
  await page.getByRole("button", { name: "Stop response" }).click();
  release();
  await expect(
    page.getByRole("button", { name: "Stop response" }),
  ).toBeHidden();
  await page.getByRole("textbox", { name: inputName }).fill("A new question");
  await expect(
    page.getByRole("button", { name: "Send message", exact: true }),
  ).toBeEnabled();
  expect(requests).toBe(1);
});

test("session restores server-owned context and messages after reload", async ({
  page,
}) => {
  await page.route("**/api/session", (route) =>
    route.fulfill({
      json: {
        messages: [
          { id: "synthetic-user", role: "user", text: "I run Test Orchard." },
          {
            id: "synthetic-assistant",
            role: "assistant",
            text: "Let’s explore your goals.",
          },
        ],
        context: { ...syntheticContext, confirmed: true },
        availability: { chat: true },
      },
    }),
  );
  await page.goto("/workspace");
  await expect(page.getByText("Let’s explore your goals.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Let’s explore your goals.")).toBeVisible();
  await page
    .getByRole("button", { name: "Your business", exact: true })
    .click();
  await expect(page.getByText("Test Orchard", { exact: true })).toBeVisible();
});

test("stale business save preserves edits, explains conflict and allows cancellation", async ({
  page,
}) => {
  await page.route("**/api/session", (route) =>
    route.fulfill({
      json: {
        messages: [],
        context: syntheticContext,
        availability: { chat: true },
      },
    }),
  );
  let submitted: Record<string, unknown> | undefined;
  await page.route("**/api/business-context", async (route) => {
    submitted = route.request().postDataJSON();
    await route.fulfill({
      status: 409,
      json: {
        error: {
          code: "CONFLICT",
          message:
            "Your business details changed. Review the latest version and try again.",
        },
      },
    });
  });
  await page.goto("/workspace");
  await page
    .getByRole("button", { name: "Your business", exact: true })
    .click();
  const review = page.getByRole("button", { name: "Review business details" });
  await review.click();
  const dialog = page.getByRole("dialog");
  const name = dialog.getByRole("textbox", {
    name: "Business name",
    exact: true,
  });
  const goals = dialog.getByRole("textbox", {
    name: "Business goals",
    exact: true,
  });
  await name.fill("Edited business name to preserve");
  await goals.fill("Edited goals to preserve");
  await dialog
    .getByRole("button", { name: "Confirm business details" })
    .click();
  await expect(dialog.getByRole("alert")).toContainText(
    "Your business details changed.",
  );
  await expect(dialog.getByRole("alert")).toContainText(
    "review the latest version",
  );
  await expect(dialog).toBeVisible();
  await expect(name).toHaveValue("Edited business name to preserve");
  await expect(goals).toHaveValue("Edited goals to preserve");
  expect(submitted?.version).toBe(1);
  expect(submitted?.confirmed).toBe(true);
  await expect(
    dialog.getByRole("button", { name: "Close dialog" }),
  ).toBeEnabled();
  await dialog.getByRole("button", { name: "Close dialog" }).click();
  await expect(dialog).toBeHidden();
  await expect(review).toBeFocused();
  await expect(page.getByText("Test Orchard", { exact: true })).toBeVisible();
  await expect(
    page.getByText("Edited business name to preserve", { exact: true }),
  ).toHaveCount(0);
});

test("assistant formatting is readable and live profiles have one next analysis action", async ({ page }) => {
  await page.route("**/api/session", route => route.fulfill({ json: {
    messages: [{ id: "formatted", role: "assistant", text: "**Your business summary**\n\n- Review your details\n- Choose an optional profile" }],
    context: { ...syntheticContext, confirmed: true }, availability: { chat: true, voice: false },
  } }));
  await page.route("**/api/google/status", route => route.fulfill({ json: {
    configured: true, connection: "connected", consent: "accepted", selectedProfile: { source: "google", title: "Synthetic shop", name: "locations/1", accountName: "accounts/1", retrievedAt: "2026-12-27", hours: [] },
  } }));
  await page.goto("/workspace");
  await expect(page.locator(".message-content strong")).toHaveText("Your business summary");
  await expect(page.locator(".message-content li")).toHaveCount(2);
  await expect(page.getByRole("button", { name: "Analyze profile", exact: true })).toBeVisible();
});
