import type { Page } from "@playwright/test";

export const emptyContext = {
  businessName: "",
  category: "",
  offer: "",
  audience: "",
  goals: "",
  confirmed: false,
  version: 0,
};
export const syntheticContext = {
  businessName: "Test Orchard",
  category: "Fruit shop",
  offer: "Fresh fruit boxes",
  audience: "Local families",
  goals: "Grow local enquiries",
  confirmed: false,
  version: 1,
};

/** Browser-only synthetic transport. No production mock flag or provider fallback. */
export async function mockSession(page: Page, chat = false) {
  await page.route("**/api/analysis", route=>route.fulfill({json:{status:"idle",stage:null,report:null}}));
  await page.route("**/api/session", (route) =>
    route.fulfill({
      json: { messages: [], context: emptyContext, availability: { chat } },
    }),
  );
}

export function sse(events: object[]) {
  return events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join("");
}

export async function mockReply(
  page: Page,
  text: string,
  context = syntheticContext,
) {
  const requests: { message: string; requestId: string }[] = [];
  await page.route("**/api/chat", async (route) => {
    requests.push(route.request().postDataJSON());
    await route.fulfill({
      status: 200,
      contentType: "text/event-stream",
      body: sse([
        { type: "text", text: text.slice(0, 20) },
        { type: "text", text: text.slice(20) },
        { type: "context", context },
        { type: "done" },
      ]),
    });
  });
  return requests;
}
