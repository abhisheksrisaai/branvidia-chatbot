import { OAuth2Client } from "google-auth-library";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resolveSession } from "../../src/server/chat/store";
import { BUSINESS_SCOPE } from "../../src/server/google/settings";
import {
  startGoogleDemo,
  googleStatus,
  listGoogleAccounts,
  listGoogleLocations,
  selectGoogleProfile,
  declineGoogle,
  disconnectGoogle,
  startGoogleConnection,
  finishGoogleConnection,
} from "../../src/server/google/service";

function guest() {
  const session = resolveSession(undefined, true);
  session.context = {
    businessName: "Visitor's own business",
    category: "Services",
    offer: "Consulting",
    audience: "Local shops",
    goals: "More enquiries",
    confirmed: true,
    version: 1,
  };
  return session;
}
beforeEach(() => {
  vi.stubEnv("GOOGLE_CLIENT_ID", "");
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "");
  vi.stubEnv("GOOGLE_TOKEN_ENCRYPTION_KEY", "");
  vi.stubGlobal(
    "fetch",
    vi.fn(() => {
      throw new Error("Demo must not call Google");
    }),
  );
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("explicit fictional demo adapter", () => {
  it("does not silently select demo data when Google configuration is unavailable", async () => {
    const session = guest();
    await expect(listGoogleAccounts(session)).rejects.toMatchObject({
      code: "GOOGLE_NOT_CONFIGURED",
    });
    await expect(
      selectGoogleProfile(
        session,
        "accounts/900000000000000001",
        "locations/900000000000000101",
      ),
    ).rejects.toMatchObject({ code: "GOOGLE_NOT_CONFIGURED" });
    expect(googleStatus(session)).toMatchObject({
      configured: false,
      connection: "disconnected",
      selectedProfile: null,
    });
    expect(fetch).not.toHaveBeenCalled();
  });
  it("requires current confirmed context for explicit demo selection", () => {
    const session = guest();
    expect(() => startGoogleDemo(session, 0)).toThrow(
      "confirm your current business details",
    );
    session.context.confirmed = false;
    expect(() => startGoogleDemo(session, 1)).toThrow(
      "confirm your current business details",
    );
  });
  it("returns fictional account, locations and source-labelled profile with no network or OAuth", async () => {
    const session = guest();
    const auth = vi.spyOn(OAuth2Client.prototype, "generateAuthUrl");
    expect(startGoogleDemo(session, 1)).toMatchObject({
      connection: "demo",
      configured: false,
      consent: "not_decided",
      selectedProfile: null,
    });
    const { accounts } = await listGoogleAccounts(session);
    expect(accounts[0]).toMatchObject({
      displayName: "Demo account — fictional",
      type: "DEMO",
    });
    const { locations } = await listGoogleLocations(session, accounts[0].name);
    expect(locations).toHaveLength(2);
    const { profile } = await selectGoogleProfile(
      session,
      accounts[0].name,
      locations[0].name,
    );
    expect(profile).toMatchObject({
      source: "demo",
      title: "Orchard Grove Market — demo",
      website: "https://example.com",
      phone: null,
      mapsUrl: null,
    });
    expect(profile.description).toContain("no Google account was connected");
    expect(session.context.businessName).toBe("Visitor's own business");
    expect(googleStatus(session)).toMatchObject({
      connection: "demo",
      consent: "not_decided",
      selectedProfile: { source: "demo" },
    });
    expect(auth).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });
  it("only exposes the account and locations defined in the explicit demo", async () => {
    const session = guest();
    startGoogleDemo(session, 1);
    await expect(
      listGoogleLocations(session, "accounts/111"),
    ).rejects.toMatchObject({ code: "GOOGLE_ACCOUNT_FORBIDDEN" });
    await expect(
      selectGoogleProfile(
        session,
        "accounts/900000000000000001",
        "locations/222",
      ),
    ).rejects.toMatchObject({ code: "GOOGLE_LOCATION_FORBIDDEN" });
    expect(googleStatus(session).selectedProfile).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });
  it("disconnect exits demo without revoking a real Google grant", async () => {
    const session = guest();
    startGoogleDemo(session, 1);
    const revoke = vi.spyOn(OAuth2Client.prototype, "revokeToken");
    expect(await disconnectGoogle(session)).toMatchObject({
      connection: "disconnected",
      selectedProfile: null,
    });
    expect(revoke).not.toHaveBeenCalled();
  });
  it("declining exits demo and clears the fictional profile", async () => {
    const session = guest();
    startGoogleDemo(session, 1);
    await selectGoogleProfile(
      session,
      "accounts/900000000000000001",
      "locations/900000000000000101",
    );
    expect(declineGoogle(session)).toMatchObject({
      connection: "disconnected",
      consent: "declined",
      selectedProfile: null,
    });
  });
  it("a successful real authorization replaces demo selection with a live connection", async () => {
    const session = guest();
    startGoogleDemo(session, 1);
    await selectGoogleProfile(
      session,
      "accounts/900000000000000001",
      "locations/900000000000000101",
    );
    vi.stubEnv("APP_URL", "http://localhost:3000");
    vi.stubEnv("GOOGLE_CLIENT_ID", "synthetic.apps.googleusercontent.com");
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "synthetic-secret");
    vi.stubEnv(
      "GOOGLE_TOKEN_ENCRYPTION_KEY",
      Buffer.alloc(32, 7).toString("base64"),
    );
    vi.spyOn(OAuth2Client.prototype, "getToken").mockResolvedValueOnce({
      tokens: { access_token: "synthetic-live-token", scope: BUSINESS_SCOPE },
    } as never);
    const { authorizationUrl } = await startGoogleConnection(session, 1);
    expect(
      await finishGoogleConnection(
        session,
        new URLSearchParams({
          state: new URL(authorizationUrl).searchParams.get("state")!,
          code: "code",
        }),
      ),
    ).toBe("connected");
    expect(googleStatus(session)).toMatchObject({
      connection: "connected",
      selectedProfile: null,
    });
    expect(fetch).not.toHaveBeenCalled();
  });
});
