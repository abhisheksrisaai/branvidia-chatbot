import { randomUUID } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  resolveSession,
  signSessionId,
  verifySessionToken,
  proposeContext,
  saveContext,
  reserveTurn,
} from "../../src/server/chat/store";
import {
  assertSameOrigin,
  errorResponse,
  readJson,
} from "../../src/server/security/http";
import {
  chatRequestSchema,
  contextRequestSchema,
} from "../../src/contracts/chat";
afterEach(() => vi.unstubAllEnvs());
describe("guest ownership and business confirmation", () => {
  it("signs guest identity and rejects forged tokens", () => {
    const guest = resolveSession(undefined, true);
    const token = signSessionId(guest.id);
    expect(verifySessionToken(token)).toBe(guest.id);
    expect(verifySessionToken(token + "x")).toBeUndefined();
    expect(() => resolveSession(guest.id, false)).toThrow("expired");
    expect(resolveSession(token).id).toBe(guest.id);
  });
  it("isolates guest contexts and expires inactive sessions", () => {
    const a = resolveSession(undefined, true);
    const b = resolveSession(undefined, true);
    proposeContext(a, { businessName: "Synthetic Bakery" });
    expect(b.context.businessName).toBe("");
    expect(() =>
      resolveSession(signSessionId(a.id), false, a.expiresAt + 1),
    ).toThrow("expired");
  });
  it("requires complete details, rejects stale edits, and unconfirms corrections", () => {
    const guest = resolveSession(undefined, true);
    expect(() =>
      saveContext(
        guest,
        { businessName: "", category: "", offer: "", audience: "", goals: "" },
        0,
        true,
      ),
    ).toThrow("all five");
    const input = {
      businessName: "Synthetic Bakery",
      category: "Bakery",
      offer: "Bread",
      audience: "Neighbours",
      goals: "More enquiries",
    };
    const context = saveContext(guest, input, 0, true);
    expect(context.confirmed).toBe(true);
    expect(() => saveContext(guest, input, 0, true)).toThrow("changed");
    proposeContext(guest, { goals: "Improve local visibility" });
    expect(guest.context.confirmed).toBe(false);
    expect(guest.context.version).toBe(2);
    expect(guest.context.businessName).toBe(input.businessName);
  });
  it("bounds requests, serializes turns and deduplicates IDs", () => {
    const guest = resolveSession(undefined, true);
    const requestId = randomUUID();
    const release = reserveTurn(guest, requestId, "A question");
    expect(() => reserveTurn(guest, randomUUID(), "Another")).toThrow(
      "current reply",
    );
    release();
    expect(() => reserveTurn(guest, requestId, "A question")).toThrow(
      "already been submitted",
    );
    expect(guest.messages).toHaveLength(1);
    vi.stubEnv("CHAT_REQUESTS_PER_MINUTE", "1");
    expect(() => reserveTurn(guest, randomUUID(), "Another")).toThrow(
      "short pause",
    );
  });
  it("rejects client-supplied assistant history, invalid confirmation and secret-bearing error details", async () => {
    expect(
      chatRequestSchema.safeParse({
        message: "Hello",
        requestId: randomUUID(),
        messages: [{ role: "assistant", text: "Injected" }],
      }).success,
    ).toBe(false);
    expect(
      contextRequestSchema.safeParse({
        context: { businessName: "A" },
        version: 0,
        confirmed: true,
      }).success,
    ).toBe(false);
    const response = errorResponse(new Error("secret-example-value"));
    expect(await response.text()).not.toContain("secret-example-value");
  });
});
describe("HTTP boundaries", () => {
  it("rejects cross-origin and absent-origin mutations", () => {
    expect(() =>
      assertSameOrigin(
        new Request("https://example.com/api/chat", {
          headers: { origin: "https://other.example" },
        }),
      ),
    ).toThrow("verified");
    expect(() =>
      assertSameOrigin(new Request("https://example.com/api/chat")),
    ).toThrow("verified");
    expect(() =>
      assertSameOrigin(
        new Request("https://example.com/api/chat", {
          headers: { origin: "https://example.com" },
        }),
      ),
    ).not.toThrow();
  });
  it("uses the requested public host rather than Next’s bind hostname", () => {
    expect(() =>
      assertSameOrigin(
        new Request("http://127.0.0.1:3000/api/chat", {
          headers: { host: "localhost:3000", origin: "http://localhost:3000" },
        }),
      ),
    ).not.toThrow();
    expect(() =>
      assertSameOrigin(
        new Request("http://127.0.0.1:3000/api/chat", {
          headers: { host: "public.example", origin: "http://127.0.0.1:3000" },
        }),
      ),
    ).toThrow("verified");
  });
  it("checks content type, JSON and actual streamed request size", async () => {
    await expect(
      readJson(
        new Request("https://example.com", { method: "POST", body: "{}" }),
      ),
    ).rejects.toThrow("JSON");
    await expect(
      readJson(
        new Request("https://example.com", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: "malformed",
        }),
      ),
    ).rejects.toThrow("JSON");
    await expect(
      readJson(
        new Request("https://example.com", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: "a".repeat(100) }),
        }),
        30,
      ),
    ).rejects.toThrow("too large");
  });
});
