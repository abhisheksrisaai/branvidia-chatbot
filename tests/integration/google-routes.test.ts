import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ChatError,
  resolveSession,
  type GuestSession,
} from "../../src/server/chat/store";
import { GET as status } from "../../src/app/api/google/status/route";
import { POST as start } from "../../src/app/api/google/start/route";
import { GET as callback } from "../../src/app/api/google/callback/route";
import { GET as accounts } from "../../src/app/api/google/accounts/route";
import { GET as locations } from "../../src/app/api/google/locations/route";
import { POST as select } from "../../src/app/api/google/select/route";
import { POST as decline } from "../../src/app/api/google/decline/route";
import { POST as disconnect } from "../../src/app/api/google/disconnect/route";
import { POST as demo } from "../../src/app/api/google/demo/route";

const boundary = vi.hoisted(() => ({ resolve: vi.fn() }));
vi.mock("../../src/server/chat/request-session", () => ({
  requestSession: boundary.resolve,
}));
let guest: GuestSession;
function request(
  path: string,
  body: unknown = {},
  origin = "http://localhost:3000",
) {
  return new Request(`http://localhost:3000/api/google/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: origin },
    body: JSON.stringify(body),
  });
}
beforeEach(() => {
  vi.stubEnv("APP_URL", "http://localhost:3000");
  vi.stubEnv("GOOGLE_CLIENT_ID", "synthetic.apps.googleusercontent.com");
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "synthetic-client-secret");
  vi.stubEnv(
    "GOOGLE_TOKEN_ENCRYPTION_KEY",
    Buffer.alloc(32, 7).toString("base64"),
  );
  guest = resolveSession(undefined, true);
  guest.context = {
    businessName: "Synthetic shop",
    category: "Fruit shop",
    offer: "Fruit boxes",
    audience: "Local families",
    goals: "More enquiries",
    confirmed: true,
    version: 1,
  };
  boundary.resolve.mockReset().mockResolvedValue(guest);
});
afterEach(() => vi.unstubAllEnvs());

describe("Google production route contracts without external calls", () => {
  it("reports missing configuration honestly with no-store and no credentials", async () => {
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "");
    const response = await status();
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toMatchObject({
      configured: false,
      connection: "disconnected",
      selectedProfile: null,
    });
  });
  it("rejects requests without an owned conversation instead of creating one", async () => {
    boundary.resolve.mockRejectedValueOnce(
      new ChatError("SESSION_EXPIRED", "Conversation expired", 401),
    );
    expect((await status()).status).toBe(401);
    expect(boundary.resolve).toHaveBeenCalledWith();
  });
  it.each([start, decline, disconnect, select, demo])(
    "rejects cross-origin writes before touching session state",
    async (route) => {
      const response = await route(
        request("unused", {}, "https://attacker.example"),
      );
      expect(response.status).toBe(403);
      expect(boundary.resolve).not.toHaveBeenCalled();
    },
  );
  it("does not accept absent/false consent or mismatched versions", async () => {
    expect(
      (await start(request("start", { consent: false, contextVersion: 1 })))
        .status,
    ).toBe(400);
    expect(
      (await start(request("start", { consent: true, contextVersion: 9 })))
        .status,
    ).toBe(409);
    guest.context.confirmed = false;
    expect(
      (await start(request("start", { consent: true, contextVersion: 1 })))
        .status,
    ).toBe(409);
  });
  it("requires the configured app origin to own the OAuth callback cookie", async () => {
    vi.stubEnv("APP_URL", "https://app.example.com");
    const response = await start(
      request("start", { consent: true, contextVersion: 1 }),
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      error: { code: "GOOGLE_ORIGIN_MISMATCH" },
    });
  });
  it("starts real Google authorization only after confirmed opt-in", async () => {
    const response = await start(
      request("start", { consent: true, contextVersion: 1 }),
    );
    expect(response.status).toBe(200);
    const body = await response.json();
    const url = new URL(body.authorizationUrl);
    expect(url.origin).toBe("https://accounts.google.com");
    expect(body).not.toHaveProperty("clientSecret");
    expect(JSON.stringify(body)).not.toContain("synthetic-client-secret");
  });
  it("redirects malformed callbacks to a fixed path without echoing code or arbitrary redirect", async () => {
    const response = await callback(
      new Request(
        "http://localhost:3000/api/google/callback?state=wrong&code=secret-code&redirect=https://attacker.example",
      ),
    );
    expect(response.status).toBe(303);
    expect(response.headers.get("Location")).toBe("/workspace?google=error");
    expect(response.headers.get("Referrer-Policy")).toBe("no-referrer");
    expect(await response.text()).toBe("");
  });
  it("decline and disconnect preserve ordinary business details", async () => {
    expect(await (await decline(request("decline"))).json()).toMatchObject({
      consent: "declined",
      connection: "disconnected",
    });
    expect(
      await (await disconnect(request("disconnect"))).json(),
    ).toMatchObject({ connection: "disconnected", selectedProfile: null });
    expect(guest.context.businessName).toBe("Synthetic shop");
    expect(guest.context.confirmed).toBe(true);
  });
  it("allows explicit demo choice without a configured Google project, keeping consent separate", async () => {
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "");
    const response = await demo(request("demo", { contextVersion: 1 }));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      configured: false,
      connection: "demo",
      consent: "not_decided",
      selectedProfile: null,
    });
  });
  it("requires actual authorization before listing accounts", async () => {
    const response = await accounts();
    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({
      error: { code: "GOOGLE_RECONNECT_REQUIRED" },
    });
  });
  it("rejects invalid resource names and extra client-supplied ownership fields", async () => {
    expect(
      (
        await locations(
          new Request(
            "http://localhost:3000/api/google/locations?accountName=accounts/../other",
          ),
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await select(
          request("select", {
            accountName: "accounts/1",
            locationName: "locations/2",
            owner: "someone-else",
          }),
        )
      ).status,
    ).toBe(400);
  });
});
