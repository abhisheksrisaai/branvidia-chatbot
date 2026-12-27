import { randomBytes } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  googleSettings,
  requireGoogleSettings,
} from "../../src/server/google/settings";
import { sealForGuest, openForGuest } from "../../src/server/google/vault";
import {
  normalizeProfile,
  locationSchema,
} from "../../src/server/google/normalize";

function configured() {
  vi.stubEnv("APP_URL", "http://localhost:3000");
  vi.stubEnv("GOOGLE_CLIENT_ID", "synthetic.apps.googleusercontent.com");
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "synthetic-client-secret");
  vi.stubEnv("GOOGLE_TOKEN_ENCRYPTION_KEY", randomBytes(32).toString("base64"));
}
afterEach(() => vi.unstubAllEnvs());
describe("Google configuration and normalized public fields", () => {
  it("disables missing configuration without exposing inputs", () => {
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "");
    expect(googleSettings().configured).toBe(false);
    expect(() => requireGoogleSettings()).toThrow("not configured");
  });
  it.each([
    "http://example.com",
    "https://example.com/path",
    "https://user:secret@example.com",
    "https://example.com?secret=1",
    "invalid",
  ])("rejects unsafe or non-origin app URL %s", (appUrl) => {
    configured();
    vi.stubEnv("APP_URL", appUrl);
    expect(googleSettings().configured).toBe(false);
  });
  it("derives an exact callback and accepts HTTPS production origins", () => {
    configured();
    vi.stubEnv("APP_URL", "https://assistant.example.com");
    expect(requireGoogleSettings().redirectUri).toBe(
      "https://assistant.example.com/api/google/callback",
    );
  });
  it("binds encrypted credentials to the guest owner and rejects tampering", () => {
    configured();
    const sealed = sealForGuest("owner-a", {
      access_token: "synthetic-access-token",
    });
    expect(sealed).not.toContain("synthetic-access-token");
    expect(openForGuest("owner-a", sealed)).toEqual({
      access_token: "synthetic-access-token",
    });
    expect(() => openForGuest("owner-b", sealed)).toThrow();
    const bytes = Buffer.from(sealed, "base64");
    bytes[bytes.length - 1] ^= 1;
    expect(() => openForGuest("owner-a", bytes.toString("base64"))).toThrow();
  });
  it("normalizes only supplied fields and removes executable links", () => {
    const profile = normalizeProfile(
      locationSchema.parse({
        name: "locations/123",
        title: "Synthetic shop",
        websiteUri: "javascript:alert(1)",
        metadata: { mapsUri: "https://maps.google.com/?cid=123" },
        untrusted: "ignored",
      }),
      "accounts/456",
    );
    expect(profile).toMatchObject({
      source: "google",
      category: null,
      description: null,
      address: "",
      website: null,
      phone: null,
      hours: [],
    });
    expect(profile.mapsUrl).toBe("https://maps.google.com/?cid=123");
    expect(profile).not.toHaveProperty("untrusted");
  });
});
