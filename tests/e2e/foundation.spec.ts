import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mockSession } from "./chat-fixtures";
test.beforeEach(async ({ page }) => {
  await mockSession(page);
  await page.route("**/api/google/status", (route) => route.fulfill({ json: {
    configured: false,
    connection: "disconnected",
    consent: "not_decided",
    selectedProfile: null,
  } }));
});
test("website, artwork, widget focus and expanded workspace", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Big possibilities",
  );
  const art = page.getByAltText(/Interlocking violet/);
  await expect(art).toBeVisible();
  await expect(art).toHaveJSProperty("complete", true);
  expect(
    await art.evaluate((el: HTMLImageElement) => el.naturalWidth),
  ).toBeGreaterThan(0);
  const launcher = page.getByRole("button", { name: /Let’s talk/ });
  await launcher.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByRole("textbox", { name: "Message the Branvidia assistant" }),
  ).toBeVisible();
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press("Tab");
    expect(
      await dialog.evaluate((el) => el.contains(document.activeElement)),
    ).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(launcher).toBeFocused();
  await launcher.click();
  await page.getByRole("link", { name: "Expand conversation" }).click();
  await expect(page).toHaveURL("/workspace");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "next step",
  );
  expect(errors).toEqual([]);
});
test("draft survives views, Google information can be cancelled, report is honest", async ({
  page,
}) => {
  await page.goto("/workspace");
  await page
    .getByRole("button", { name: "Explore Branvidia’s services" })
    .click();
  const message = page.getByRole("textbox", {
    name: "Message the Branvidia assistant",
  });
  await expect(message).toHaveValue("Explore Branvidia’s services");
  await message.fill("My business draft");
  await expect(
    page.getByRole("button", { name: "Send message", exact: true }),
  ).toBeDisabled();
  const voice = page.getByRole("button", { name: "Start voice conversation" });
  if (await voice.isEnabled()) {
    await voice.click();
    await expect(page.getByRole("region", { name: "Voice conversation" })).toContainText("Your recording is sent to Cloudflare for transcription");
    await expect(page.getByRole("button", { name: "Start speaking" })).toBeVisible();
    await expect(page.getByText("Requesting microphone access", { exact: false })).toHaveCount(0);
  } else {
    await expect(voice).toBeDisabled();
  }
  await page
    .getByRole("button", { name: "Your business", exact: true })
    .click();
  await expect(page.getByText("Not provided yet")).toHaveCount(5);
  await page.getByRole("button", { name: /About connecting Google/ }).click();
  await expect(page.getByRole("dialog")).toContainText(
    "No authorization has been requested",
  );
  await page.getByRole("button", { name: "Close Google connection" }).click();
  await expect(
    page.getByRole("button", { name: /About connecting Google/ }),
  ).toBeFocused();
  await page.getByRole("button", { name: "Your report", exact: true }).click();
  await expect(
    page.getByText("No analysis has been run.", { exact: false }),
  ).toBeVisible();
  await expect(page.locator(".report-sections h2")).toHaveCount(8);
  await page.getByRole("button", { name: "Conversation", exact: true }).click();
  await expect(message).toHaveValue("My business draft");
});
test("accessible screens, dialogs and responsive reflow", async ({ page }) => {
  for (const route of ["/", "/workspace"]) {
    await page.goto(route);
    expect(
      (
        await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
          .analyze()
      ).violations,
    ).toEqual([]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await page
    .getByRole("button", { name: "Your business", exact: true })
    .click();
  await page.getByRole("button", { name: /About connecting Google/ }).click();
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze()
    ).violations,
  ).toEqual([]);
});
test("narrow view, reduced motion, keyboard entry and missing page", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Skip to content" }),
  ).toBeFocused();
  expect(
    await page.evaluate(
      () => getComputedStyle(document.documentElement).scrollBehavior,
    ),
  ).toBe("auto");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.goto("/workspace");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.goto("/missing-page");
  await expect(
    page.getByRole("heading", { name: "This page isn’t here." }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Back to Branvidia" }).click();
  await expect(page).toHaveURL("/");
});
test("capture reviewed screens", async ({ page }, testInfo) => {
  await page.goto("/");
  await page
    .getByAltText(/Interlocking violet/)
    .evaluate((img: HTMLImageElement) => img.decode());
  await page.screenshot({
    path: `docs/verification/phase-2-${testInfo.project.name}-website.png`,
    fullPage: true,
  });
  await page.goto("/workspace");
  await page.screenshot({
    path: `docs/verification/phase-2-${testInfo.project.name}-workspace.png`,
    fullPage: true,
  });
});

test("navigation, report accessibility, image layout stability and zoom reflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  const image = page.getByAltText(/Interlocking violet/);
  const boxBefore = await image.boundingBox();
  await image.evaluate((element: HTMLImageElement) => element.decode());
  const boxAfter = await image.boundingBox();
  expect(boxBefore?.height).toBe(boxAfter?.height);
  await page.getByRole("link", { name: "Our expertise", exact: true }).click();
  await expect(page).toHaveURL("/#expertise");
  await page.getByRole("link", { name: "How it works", exact: true }).click();
  await expect(page).toHaveURL("/#how-it-works");
  // 1280px desktop at 200% browser zoom has a 640 CSS-pixel layout viewport.
  // This verifies that effective layout; native browser chrome zoom is not automated.
  await page.setViewportSize({ width: 640, height: 450 });
  await page.goto("/");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("link", { name: "Meet your assistant" }).click();
  await page
    .getByRole("textbox", { name: "Message the Branvidia assistant" })
    .fill("A longer draft at a magnified viewport");
  await page.getByRole("button", { name: "Your report", exact: true }).click();
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze()
    ).violations,
  ).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "Conversation", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "Message the Branvidia assistant" }),
  ).toHaveValue("A longer draft at a magnified viewport");
});
