import { test, expect } from "@playwright/test";
import { emptyContext, syntheticContext } from "./chat-fixtures";

/** These exercise real production routes. None sends a valid provider request. */
test("session is private, uncached, cookie-owned and isolated from a second guest", async ({
  request,
  playwright,
  baseURL,
}) => {
  const first = await request.get("/api/session");
  expect(first.status()).toBe(200);
  expect(first.headers()["cache-control"]).toContain("no-store");
  expect(first.headers()["set-cookie"]).toMatch(/HttpOnly/i);
  expect(first.headers()["set-cookie"]).toMatch(/SameSite=Lax/i);
  const state = await request.storageState();
  const guestCookie = state.cookies.find(
    (cookie) => cookie.name === "branvidia_guest",
  );
  expect(guestCookie?.httpOnly).toBe(true);
  expect(guestCookie?.sameSite).toBe("Lax");
  const json = await first.json();
  expect(Object.keys(json).sort()).toEqual([
    "availability",
    "context",
    "messages",
  ]);
  expect(json.messages).toEqual([]);
  expect(json.context).toEqual(emptyContext);
  expect(typeof json.availability.chat).toBe("boolean");
  const separate = await playwright.request.newContext({ baseURL });
  try {
    const second = await separate.get("/api/session");
    expect((await second.json()).messages).toEqual([]);
    expect((await second.json()).context).toEqual(emptyContext);
    const otherCookie = (await separate.storageState()).cookies.find(
      (cookie) => cookie.name === "branvidia_guest",
    );
    expect(otherCookie?.value).not.toBe(guestCookie?.value);
    const context = {
      businessName: syntheticContext.businessName,
      category: syntheticContext.category,
      offer: syntheticContext.offer,
      audience: syntheticContext.audience,
      goals: syntheticContext.goals,
    };
    const updated = await request.post("/api/business-context", {
      headers: { origin: new URL(baseURL!).origin },
      data: { context, version: 0, confirmed: true },
    });
    expect(updated.status()).toBe(200);
    expect((await (await separate.get("/api/session")).json()).context).toEqual(
      emptyContext,
    );
  } finally {
    await separate.dispose();
  }
});

test("cross-origin and missing-origin writes fail before any provider call", async ({
  request,
  baseURL,
}) => {
  await request.get("/api/session");
  for (const endpoint of ["/api/chat", "/api/business-context"]) {
    const crossOrigin = await request.post(endpoint, {
      headers: { origin: "https://untrusted.example" },
      data: {},
    });
    expect(crossOrigin.status()).toBe(403);
    expect((await crossOrigin.json()).error.code).toBe("INVALID_ORIGIN");
    const noOrigin = await request.post(endpoint, { data: {} });
    expect(noOrigin.status()).toBe(403);
  }
  expect(new URL(baseURL!).origin).not.toBe("https://untrusted.example");
});

test("voice endpoint rejects cross-origin and unsupported audio before any model call", async ({ request, baseURL }) => {
  await request.get("/api/session");
  const crossOrigin = await request.post("/api/voice/transcribe", {
    headers: { Origin: "https://attacker.example", "Content-Type": "audio/mpeg" },
    data: Buffer.from([1, 2, 3]),
  });
  expect(crossOrigin.status()).toBe(403);
  const unsupported = await request.post("/api/voice/transcribe", {
    headers: { Origin: baseURL!, "Content-Type": "application/octet-stream" },
    data: Buffer.from([1, 2, 3]),
  });
  expect(unsupported.status()).toBe(415);
  const emptyTranscript = await request.post("/api/voice/turn", {
    headers: { Origin: baseURL!, "Content-Type": "application/json" },
    data: { transcript: "   " },
  });
  expect(emptyTranscript.status()).toBe(400);
  expect((await emptyTranscript.json()).error.code).toBe("INVALID_TRANSCRIPT");
});

test("invalid JSON, content type, oversized bodies and invalid schemas fail safely", async ({
  request,
  baseURL,
}) => {
  const origin = new URL(baseURL!).origin;
  await request.get("/api/session");
  const malformed = await request.post("/api/chat", {
    headers: { origin, "content-type": "application/json" },
    data: '{"secret-marker":',
  });
  expect(malformed.status()).toBe(400);
  expect(await malformed.text()).not.toContain("secret-marker");
  const wrongType = await request.post("/api/chat", {
    headers: { origin, "content-type": "text/plain" },
    data: "private-input",
  });
  expect(wrongType.status()).toBe(415);
  expect(await wrongType.text()).not.toContain("private-input");
  const tooLarge = await request.post("/api/chat", {
    headers: { origin, "content-type": "application/json" },
    data: JSON.stringify({ message: "a".repeat(13000) }),
  });
  expect(tooLarge.status()).toBe(413);
  expect((await tooLarge.json()).error.code).toBe("REQUEST_TOO_LARGE");
  for (const data of [
    {},
    { message: "", requestId: "invalid-id" },
    { message: "private-untrusted-value", requestId: "invalid-id" },
    {
      message: "a".repeat(2001),
      requestId: "dcd77e12-8be5-4442-8120-28b849444515",
    },
  ]) {
    const invalid = await request.post("/api/chat", {
      headers: { origin },
      data,
    });
    expect(invalid.status()).toBe(400);
    expect((await invalid.json()).error.code).toBe("INVALID_REQUEST");
    expect(await invalid.text()).not.toContain("private-untrusted-value");
  }
});

test("business confirmation requires complete values and preserves confirmed corrections with version control", async ({
  request,
  baseURL,
}) => {
  const origin = new URL(baseURL!).origin;
  await request.get("/api/session");
  const partial = await request.post("/api/business-context", {
    headers: { origin },
    data: {
      context: {
        businessName: "Synthetic Shop",
        category: "",
        offer: "",
        audience: "",
        goals: "",
      },
      version: 0,
      confirmed: true,
    },
  });
  expect(partial.status()).toBe(422);
  expect((await partial.json()).error.code).toBe("INCOMPLETE_CONTEXT");
  const context = {
    businessName: "Synthetic Shop",
    category: "Florist",
    offer: "Seasonal bouquets",
    audience: "Neighbourhood customers",
    goals: "More local enquiries",
  };
  const confirmed = await request.post("/api/business-context", {
    headers: { origin },
    data: { context, version: 0, confirmed: true },
  });
  expect(confirmed.status()).toBe(200);
  expect((await confirmed.json()).context).toEqual({
    ...context,
    version: 1,
    confirmed: true,
  });
  const restored = await request.get("/api/session");
  expect((await restored.json()).context).toEqual({
    ...context,
    version: 1,
    confirmed: true,
  });
  const stale = await request.post("/api/business-context", {
    headers: { origin },
    data: {
      context: { ...context, businessName: "Stale edit" },
      version: 0,
      confirmed: true,
    },
  });
  expect(stale.status()).toBe(409);
  expect((await stale.json()).error.code).toBe("CONFLICT");
  const corrected = { ...context, businessName: "Synthetic Flowers" };
  const correction = await request.post("/api/business-context", {
    headers: { origin },
    data: { context: corrected, version: 1, confirmed: true },
  });
  expect(correction.status()).toBe(200);
  expect((await (await request.get("/api/session")).json()).context).toEqual({
    ...corrected,
    version: 2,
    confirmed: true,
  });
});

test("context mutation without a guest session fails with a safe session error", async ({
  request,
  baseURL,
}) => {
  const response = await request.post("/api/business-context", {
    headers: { origin: new URL(baseURL!).origin },
    data: {
      context: {
        businessName: "Synthetic Shop",
        category: "Retail",
        offer: "Gifts",
        audience: "Local customers",
        goals: "Enquiries",
      },
      version: 0,
      confirmed: true,
    },
  });
  expect(response.status()).toBe(401);
  expect((await response.json()).error.code).toBe("SESSION_EXPIRED");
});
