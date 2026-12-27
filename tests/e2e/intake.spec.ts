import { expect, test } from "@playwright/test";
import { emptyContext, mockReply, mockSession, syntheticContext } from "./chat-fixtures";

test.beforeEach(async ({ page }) => {
  await page.route("**/api/google/status", route => route.fulfill({ json: { configured: false, connection: "disconnected", consent: "not_decided", selectedProfile: null } }));
  await page.route("**/api/analysis", route => route.fulfill({ json: { status: "idle", stage: null, report: null } }));
});

test("starter chips send immediately in the widget and preserve the understood business card", async ({ page }) => {
  await mockSession(page, true);
  const requests = await mockReply(page, "Please check these business details.");
  await page.route("**/api/business-context", async route => {
    const body = route.request().postDataJSON();
    expect(body.confirmed).toBe(true);
    expect(Object.keys(body.context).sort()).toEqual(["audience", "businessName", "category", "goals", "offer"]);
    await route.fulfill({ json: { context: { ...body.context, confirmed: true, version: 2 } } });
  });
  await page.goto("/");
  await page.getByRole("button", { name: /Let’s talk/ }).click();
  const widget = page.getByRole("dialog");
  await widget.getByRole("button", { name: "Explore Branvidia’s services", exact: true }).click();
  await expect(widget.getByText("Please check these business details.", { exact: true })).toBeVisible();
  expect(requests).toHaveLength(1);
  expect(requests[0].message).toBe("Explore Branvidia’s services");
  const details = widget.getByRole("region", { name: "What we’ve understood" });
  await expect(details).toContainText(syntheticContext.businessName);
  await expect(details).toContainText(syntheticContext.offer);
  await details.getByRole("button", { name: "Confirm details", exact: true }).click();
  await expect(details).toContainText("Details confirmed. Google connection is optional.");
});

test("workspace starter sends on tap and incomplete details explain confirmation gating", async ({ page }) => {
  await mockSession(page, true);
  const requests = await mockReply(page, "What type of business do you run?", { ...emptyContext, businessName: "Synthetic shop", version: 1 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Understand my online presence", exact: true }).click();
  await expect(page.getByLabel("Business type suggestions")).toBeVisible();
  await expect(page.getByRole("button", { name: "Confirm details", exact: true })).toBeDisabled();
  await expect(page.getByText("Fill in all five details before confirming.", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Local shop", exact: true }).click();
  await expect.poll(() => requests.length).toBe(2);
  expect(requests[1].message).toBe("My business category is Local shop.");
});
