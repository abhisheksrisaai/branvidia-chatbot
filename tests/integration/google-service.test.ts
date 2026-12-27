import { OAuth2Client } from "google-auth-library";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resolveSession, type GuestSession } from "../../src/server/chat/store";
import { BUSINESS_SCOPE } from "../../src/server/google/settings";
import {
  googleStatus,
  startGoogleConnection,
  finishGoogleConnection,
  listGoogleAccounts,
  listGoogleLocations,
  selectGoogleProfile,
  declineGoogle,
  disconnectGoogle,
  retrieveGoogleEvidence,
} from "../../src/server/google/service";

const fetchMock = vi.fn<typeof fetch>();
function session(): GuestSession {
  const guest = resolveSession(undefined, true);
  guest.context = {
    businessName: "Synthetic shop",
    category: "Fruit shop",
    offer: "Fruit boxes",
    audience: "Local families",
    goals: "More enquiries",
    confirmed: true,
    version: 1,
  };
  return guest;
}
async function connected(guest = session()) {
  const { authorizationUrl } = await startGoogleConnection(
    guest,
    guest.context.version,
  );
  const url = new URL(authorizationUrl);
  const params = new URLSearchParams({
    state: url.searchParams.get("state")!,
    code: "synthetic-code",
  });
  expect(await finishGoogleConnection(guest, params)).toBe("connected");
  return guest;
}
function json(value: unknown, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "Content-Type": "application/json" },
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
  vi.spyOn(OAuth2Client.prototype, "getToken").mockResolvedValue({
    tokens: {
      access_token: "synthetic-access",
      refresh_token: "synthetic-refresh",
      scope: BUSINESS_SCOPE,
      expiry_date: Date.now() + 3600000,
    },
  } as never);
  vi.spyOn(OAuth2Client.prototype, "getAccessToken").mockResolvedValue({
    token: "synthetic-access",
  } as never);
  vi.spyOn(OAuth2Client.prototype, "revokeToken").mockResolvedValue(
    {} as never,
  );
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("Google OAuth and read-only profile adapter with synthetic network boundaries", () => {
  it("does not offer authorization until business context is explicitly confirmed", async () => {
    const guest = session();
    guest.context.confirmed = false;
    await expect(startGoogleConnection(guest, 1)).rejects.toMatchObject({
      code: "BUSINESS_CONFIRMATION_REQUIRED",
    });
    expect(googleStatus(guest).consent).toBe("not_decided");
    expect(OAuth2Client.prototype.getToken).not.toHaveBeenCalled();
  });
  it("rejects profile selection while business context is unconfirmed", async () => {
    const guest = await connected();
    guest.context.confirmed = false;
    await expect(
      selectGoogleProfile(guest, "accounts/1", "locations/10"),
    ).rejects.toMatchObject({ code: "BUSINESS_CONFIRMATION_REQUIRED" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("expires and wipes Google credentials with the owning guest session", async () => {
    const guest = await connected();
    guest.expiresAt = Date.now() - 1;
    expect(() => googleStatus(guest)).toThrow("conversation has expired");
    // Reviving the synthetic object cannot recover the deleted authorization.
    guest.expiresAt = Date.now() + 60000;
    expect(googleStatus(guest).connection).toBe("disconnected");
    await expect(listGoogleAccounts(guest)).rejects.toMatchObject({
      code: "GOOGLE_RECONNECT_REQUIRED",
    });
  });
  it("honors normal chat extensions of the shared guest lifetime", async () => {
    const guest = await connected();
    const oldExpiry = guest.expiresAt;
    guest.expiresAt = oldExpiry + 3600000;
    vi.spyOn(Date, "now").mockReturnValue(oldExpiry + 1);
    expect(googleStatus(guest).connection).toBe("connected");
  });
  it("creates a Google-only scope, session-bound state and S256 PKCE callback", async () => {
    const guest = session();
    const { authorizationUrl } = await startGoogleConnection(guest, 1);
    const url = new URL(authorizationUrl);
    expect(url.origin).toBe("https://accounts.google.com");
    expect(url.searchParams.get("scope")).toBe(BUSINESS_SCOPE);
    expect(url.searchParams.get("redirect_uri")).toBe(
      "http://localhost:3000/api/google/callback",
    );
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    expect(url.searchParams.get("code_challenge")).toBeTruthy();
    const params = new URLSearchParams({
      state: url.searchParams.get("state")!,
      code: "synthetic-code",
    });
    expect(await finishGoogleConnection(session(), params)).toBe("error");
    expect(OAuth2Client.prototype.getToken).not.toHaveBeenCalled();
    expect(await finishGoogleConnection(guest, params)).toBe("connected");
    expect(await finishGoogleConnection(guest, params)).toBe("error");
    expect(OAuth2Client.prototype.getToken).toHaveBeenCalledTimes(1);
    expect(OAuth2Client.prototype.getToken).toHaveBeenCalledWith(
      expect.objectContaining({
        code: "synthetic-code",
        codeVerifier: expect.any(String),
      }),
    );
    expect(JSON.stringify(googleStatus(guest))).not.toMatch(
      /synthetic-access|synthetic-refresh|codeVerifier/,
    );
  });
  it("records cancellation without trading a code or fabricating a connection", async () => {
    const guest = session();
    const { authorizationUrl } = await startGoogleConnection(guest, 1);
    const state = new URL(authorizationUrl).searchParams.get("state")!;
    expect(
      await finishGoogleConnection(
        guest,
        new URLSearchParams({ state, error: "access_denied" }),
      ),
    ).toBe("cancelled");
    expect(googleStatus(guest)).toMatchObject({
      connection: "disconnected",
      issue: { code: "GOOGLE_CANCELLED" },
    });
    expect(OAuth2Client.prototype.getToken).not.toHaveBeenCalled();
  });
  it("expires pending consent after ten minutes without exchanging a code", async () => {
    const guest = session();
    const { authorizationUrl } = await startGoogleConnection(guest, 1);
    const now = Date.now();
    vi.spyOn(Date, "now").mockReturnValue(now + 10 * 60 * 1000 + 1);
    expect(
      await finishGoogleConnection(
        guest,
        new URLSearchParams({
          state: new URL(authorizationUrl).searchParams.get("state")!,
          code: "code",
        }),
      ),
    ).toBe("error");
    expect(OAuth2Client.prototype.getToken).not.toHaveBeenCalled();
  });
  it("rejects missing Business Profile scope", async () => {
    vi.mocked(OAuth2Client.prototype.getToken).mockResolvedValue({
      tokens: { access_token: "synthetic-access", scope: "openid email" },
    } as never);
    const guest = session();
    const { authorizationUrl } = await startGoogleConnection(guest, 1);
    expect(
      await finishGoogleConnection(
        guest,
        new URLSearchParams({
          state: new URL(authorizationUrl).searchParams.get("state")!,
          code: "code",
        }),
      ),
    ).toBe("error");
    expect(googleStatus(guest)).toMatchObject({
      connection: "disconnected",
      issue: { code: "GOOGLE_SCOPE_REQUIRED" },
    });
  });
  it("rejects changed business details during authorization", async () => {
    const guest = session();
    const { authorizationUrl } = await startGoogleConnection(guest, 1);
    guest.context.version++;
    expect(
      await finishGoogleConnection(
        guest,
        new URLSearchParams({
          state: new URL(authorizationUrl).searchParams.get("state")!,
          code: "code",
        }),
      ),
    ).toBe("error");
    expect(OAuth2Client.prototype.getToken).not.toHaveBeenCalled();
  });
  it("declining invalidates a pending OAuth request without affecting chat context", async () => {
    const guest = session();
    const { authorizationUrl } = await startGoogleConnection(guest, 1);
    expect(declineGoogle(guest)).toMatchObject({
      consent: "declined",
      connection: "disconnected",
    });
    expect(
      await finishGoogleConnection(
        guest,
        new URLSearchParams({
          state: new URL(authorizationUrl).searchParams.get("state")!,
          code: "code",
        }),
      ),
    ).toBe("error");
    expect(guest.context.confirmed).toBe(true);
    expect(OAuth2Client.prototype.getToken).not.toHaveBeenCalled();
  });
  it("paginates accounts with bounded read-only URLs and bearer auth", async () => {
    const guest = await connected();
    fetchMock
      .mockResolvedValueOnce(
        json({
          accounts: [
            { name: "accounts/1", accountName: "First", type: "PERSONAL" },
          ],
          nextPageToken: "next-page",
        }),
      )
      .mockResolvedValueOnce(
        json({ accounts: [{ name: "accounts/2", accountName: "Second" }] }),
      );
    expect(await listGoogleAccounts(guest)).toEqual({
      accounts: [
        { name: "accounts/1", displayName: "First", type: "PERSONAL" },
        { name: "accounts/2", displayName: "Second", type: "UNKNOWN" },
      ],
      complete: true,
    });
    expect(
      new URL(String(fetchMock.mock.calls[1][0])).searchParams.get("pageToken"),
    ).toBe("next-page");
    expect(
      fetchMock.mock.calls.every(([, init]) => init?.method === "GET"),
    ).toBe(true);
    expect(fetchMock.mock.calls[0][1]?.headers).toEqual({
      Authorization: "Bearer synthetic-access",
    });
  });
  it("preserves explicit partial coverage when a later accounts page is unavailable", async () => {
    const guest = await connected();
    fetchMock
      .mockResolvedValueOnce(
        json({ accounts: [{ name: "accounts/1" }], nextPageToken: "page2" }),
      )
      .mockResolvedValueOnce(json({}, 503));
    expect(await listGoogleAccounts(guest)).toMatchObject({
      accounts: [{ name: "accounts/1" }],
      complete: false,
    });
  });
  it("does not mislabel an empty accessible locations result as disconnection", async () => {
    const guest = await connected();
    fetchMock
      .mockResolvedValueOnce(json({ accounts: [{ name: "accounts/1" }] }))
      .mockResolvedValueOnce(json({ locations: [] }));
    expect(await listGoogleLocations(guest, "accounts/1")).toEqual({
      locations: [],
      complete: true,
    });
    expect(googleStatus(guest).connection).toBe("connected");
  });
  it("denies another account before requesting its locations", async () => {
    const guest = await connected();
    fetchMock.mockResolvedValueOnce(
      json({ accounts: [{ name: "accounts/1" }] }),
    );
    await expect(
      listGoogleLocations(guest, "accounts/2"),
    ).rejects.toMatchObject({ code: "GOOGLE_ACCOUNT_FORBIDDEN" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it("checks account and location membership before fetching real profile fields", async () => {
    const guest = await connected();
    fetchMock
      .mockResolvedValueOnce(json({ accounts: [{ name: "accounts/1" }] }))
      .mockResolvedValueOnce(
        json({
          locations: [{ name: "locations/10", title: "Synthetic shop" }],
        }),
      )
      .mockResolvedValueOnce(
        json({
          name: "locations/10",
          title: "Synthetic shop",
          profile: { description: "Fresh fruit boxes" },
          categories: { primaryCategory: { displayName: "Fruit shop" } },
          websiteUri: "https://example.com",
          storefrontAddress: {
            addressLines: ["1 Test Street"],
            locality: "Test City",
          },
        }),
      );
    expect(
      await selectGoogleProfile(guest, "accounts/1", "locations/10"),
    ).toMatchObject({
      profile: {
        source: "google",
        name: "locations/10",
        title: "Synthetic shop",
        category: "Fruit shop",
        description: "Fresh fruit boxes",
        address: "1 Test Street, Test City",
        phone: null,
      },
    });
    expect(
      new URL(String(fetchMock.mock.calls[2][0])).searchParams.get("readMask"),
    ).toContain("profile");
    expect(googleStatus(guest).selectedProfile?.name).toBe("locations/10");
    guest.context.confirmed = false;
    guest.context.version++;
    expect(googleStatus(guest).selectedProfile).toBeNull();
    await expect(listGoogleAccounts(session())).rejects.toMatchObject({
      code: "GOOGLE_RECONNECT_REQUIRED",
    });
  });
  it("blocks a location not listed in the selected account", async () => {
    const guest = await connected();
    fetchMock
      .mockResolvedValueOnce(json({ accounts: [{ name: "accounts/1" }] }))
      .mockResolvedValueOnce(json({ locations: [{ name: "locations/10" }] }));
    await expect(
      selectGoogleProfile(guest, "accounts/1", "locations/99"),
    ).rejects.toMatchObject({ code: "GOOGLE_LOCATION_FORBIDDEN" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
  it.each([
    [403, "GOOGLE_API_DENIED"],
    [429, "GOOGLE_RATE_LIMIT"],
    [401, "GOOGLE_RECONNECT_REQUIRED"],
  ] as const)(
    "classifies Google HTTP %s without exposing raw responses",
    async (status, code) => {
      const guest = await connected();
      fetchMock.mockResolvedValueOnce(
        json({ sensitive: "DO_NOT_ECHO_PROVIDER" }, status),
      );
      await expect(listGoogleAccounts(guest)).rejects.toMatchObject({ code });
      expect(JSON.stringify(googleStatus(guest))).not.toContain(
        "DO_NOT_ECHO_PROVIDER",
      );
      if (status === 401)
        expect(googleStatus(guest).connection).toBe("reconnect_required");
    },
  );
  it("maps invalid_grant during refresh to reconnect without retrying", async () => {
    const guest = await connected();
    vi.mocked(OAuth2Client.prototype.getAccessToken).mockRejectedValueOnce({
      response: { status: 400, data: { error: "invalid_grant" } },
    });
    await expect(listGoogleAccounts(guest)).rejects.toMatchObject({
      code: "GOOGLE_RECONNECT_REQUIRED",
    });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(googleStatus(guest).connection).toBe("reconnect_required");
  });
  it("preserves the current principal's refresh token after access-token refresh", async () => {
    const guest = await connected();
    vi.mocked(OAuth2Client.prototype.getAccessToken).mockImplementationOnce(
      function (this: OAuth2Client) {
        this.emit("tokens", {
          access_token: "refreshed-access",
          expiry_date: Date.now() + 3600000,
        });
        return Promise.resolve({ token: "refreshed-access" }) as never;
      },
    );
    fetchMock.mockResolvedValueOnce(json({ accounts: [] }));
    await listGoogleAccounts(guest);
    await disconnectGoogle(guest);
    expect(OAuth2Client.prototype.revokeToken).toHaveBeenCalledWith(
      "synthetic-refresh",
    );
  });
  it("does not carry a previous account's refresh token into a new account choice", async () => {
    const guest = await connected();
    const { authorizationUrl } = await startGoogleConnection(guest, 1);
    vi.mocked(OAuth2Client.prototype.getToken).mockResolvedValueOnce({
      tokens: {
        access_token: "different-account-access",
        scope: BUSINESS_SCOPE,
      },
    } as never);
    expect(
      await finishGoogleConnection(
        guest,
        new URLSearchParams({
          state: new URL(authorizationUrl).searchParams.get("state")!,
          code: "new-account-code",
        }),
      ),
    ).toBe("connected");
    await disconnectGoogle(guest);
    expect(OAuth2Client.prototype.revokeToken).toHaveBeenCalledWith(
      "different-account-access",
    );
  });
  it("maps network timeout to a safe recoverable status", async () => {
    const guest = await connected();
    fetchMock.mockRejectedValueOnce(
      new DOMException("private diagnostics", "TimeoutError"),
    );
    await expect(listGoogleAccounts(guest)).rejects.toMatchObject({
      code: "GOOGLE_TIMEOUT",
      status: 504,
    });
    expect(JSON.stringify(googleStatus(guest))).not.toContain(
      "private diagnostics",
    );
  });
  it("disconnect clears local credentials even if Google revocation cannot be confirmed", async () => {
    const guest = await connected();
    vi.mocked(OAuth2Client.prototype.revokeToken).mockRejectedValueOnce(
      new Error("PRIVATE_DIAGNOSTIC"),
    );
    expect(await disconnectGoogle(guest)).toMatchObject({
      connection: "disconnected",
      selectedProfile: null,
      issue: { code: "GOOGLE_REVOCATION_UNCONFIRMED" },
    });
    expect(JSON.stringify(googleStatus(guest))).not.toContain(
      "PRIVATE_DIAGNOSTIC",
    );
    await expect(listGoogleAccounts(guest)).rejects.toMatchObject({
      code: "GOOGLE_RECONNECT_REQUIRED",
    });
  });
  it("a disconnect wins over an in-flight token exchange", async () => {
    const guest = session();
    const { authorizationUrl } = await startGoogleConnection(guest, 1);
    let resolveExchange!: (value: never) => void;
    vi.mocked(OAuth2Client.prototype.getToken).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveExchange = resolve;
        }) as never,
    );
    const finish = finishGoogleConnection(
      guest,
      new URLSearchParams({
        state: new URL(authorizationUrl).searchParams.get("state")!,
        code: "code",
      }),
    );
    await vi.waitFor(() => expect(resolveExchange).toBeTypeOf("function"));
    await disconnectGoogle(guest);
    resolveExchange({
      tokens: { access_token: "late-token", scope: BUSINESS_SCOPE },
    } as never);
    expect(await finish).toBe("error");
    expect(googleStatus(guest).connection).toBe("disconnected");
  });
  it("bounds repeated page tokens instead of looping forever", async () => {
    const guest = await connected();
    fetchMock.mockResolvedValue(
      json({ accounts: [{ name: "accounts/1" }], nextPageToken: "repeated" }),
    );
    expect(await listGoogleAccounts(guest)).toMatchObject({ complete: false });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
  it("does not use GET data requests for mutation operations", async () => {
    const guest = await connected();
    fetchMock.mockResolvedValue(json({ accounts: [] }));
    await listGoogleAccounts(guest);
    expect(await disconnectGoogle(guest)).toMatchObject({
      connection: "disconnected",
    });
    expect(OAuth2Client.prototype.revokeToken).toHaveBeenCalledWith(
      "synthetic-refresh",
    );
    expect(
      fetchMock.mock.calls.every(([, init]) => init?.method === "GET"),
    ).toBe(true);
  });
});

it("revalidates selected profile ownership before live review/media reads", async () => {
  const guest = await connected();
  fetchMock.mockImplementation(async (input) => {
    const url = new URL(String(input));
    if (url.pathname.endsWith("/accounts")) return json({ accounts: [{ name: "accounts/1", accountName: "Synthetic" }] });
    if (url.pathname.endsWith("/accounts/1/locations")) return json({ locations: [{ name: "locations/10", title: "Synthetic" }] });
    return json({ name: "locations/10", title: "Synthetic" });
  });
  await selectGoogleProfile(guest, "accounts/1", "locations/10");
  fetchMock.mockClear();
  fetchMock.mockImplementation(async input => String(input).includes("/accounts/1/locations") ? json({ locations: [] }) : json({ accounts: [{ name: "accounts/1", accountName: "Synthetic" }] }));
  await expect(retrieveGoogleEvidence(guest, new AbortController().signal)).rejects.toMatchObject({ code: "GOOGLE_LOCATION_FORBIDDEN" });
  expect(fetchMock.mock.calls.some(([url]) => /\/(reviews|media)(?:\?|$)/.test(String(url)))).toBe(false);
});
