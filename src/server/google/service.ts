import { durableGet, durablePut, durableDelete } from "@/server/storage/durable";
import { clearGoogleAnalysisHistory } from "@/server/analysis/history";
import { randomBytes, timingSafeEqual } from "node:crypto";
import {
  OAuth2Client,
  CodeChallengeMethod,
  type Credentials,
} from "google-auth-library";
import { ChatError, type GuestSession } from "@/server/chat/store";
import type {
  GoogleStatus,
  GoogleAccountsResponse,
  GoogleLocationsResponse,
  GoogleProfile,
} from "@/contracts/google";
import {
  BUSINESS_SCOPE,
  GOOGLE_LIMITS,
  googleSettings,
  requireGoogleSettings,
} from "./settings";
import { sealForGuest, openForGuest } from "./vault";
import { demoAccounts, demoLocations, demoProfile } from "./demo";
import {
  accountNameSchema,
  locationNameSchema,
  accountsPageSchema,
  locationsPageSchema,
  locationSchema,
  normalizeAccount,
  normalizeLocation,
  normalizeProfile,
} from "./normalize";

type Pending = {
  state: string;
  verifier: string;
  expiresAt: number;
  contextVersion: number;
};
type Connection = {
  expiresAt: number;
  ownerSession: GuestSession;
  generation: number;
  consent: GoogleStatus["consent"];
  connection: GoogleStatus["connection"];
  encryptedTokens?: string;
  pending?: Pending;
  selectedProfile: GoogleProfile | null;
  selectedContextVersion?: number;
  issue?: GoogleStatus["issue"];
  recentRequests: number[];
  busy: boolean;
  revoking?: boolean;
};
const globalStore = globalThis as typeof globalThis & {
  __branvidiaGoogle?: Map<string, Connection>;
  __branvidiaGoogleBudget?: { active: number; requests: number[] };
  __branvidiaGoogleCleanup?: ReturnType<typeof setInterval>;
};
const connections = (globalStore.__branvidiaGoogle ??= new Map<
  string,
  Connection
>());
const budget = (globalStore.__branvidiaGoogleBudget ??= {
  active: 0,
  requests: [],
});
function pruneExpiredConnections(now = Date.now()) {
  for (const [id, value] of connections) {
    // The existing guest object is mutable: ordinary chat activity can extend
    // its lifetime without requiring a Google API call.
    if (value.ownerSession.expiresAt <= now) {
      value.generation++;
      value.encryptedTokens = undefined;
      value.pending = undefined;
      value.selectedProfile = null;
      connections.delete(id);
      durableDelete("google", id);
    }
  }
}
if (!globalStore.__branvidiaGoogleCleanup) {
  globalStore.__branvidiaGoogleCleanup = setInterval(
    pruneExpiredConnections,
    60000,
  );
  globalStore.__branvidiaGoogleCleanup.unref();
}
const READ_MASK =
  "name,title,storefrontAddress,categories,profile,websiteUri,phoneNumbers,regularHours,metadata";
const ACCOUNTS_BASE = "https://mybusinessaccountmanagement.googleapis.com/v1";
const LOCATIONS_BASE =
  "https://mybusinessbusinessinformation.googleapis.com/v1";

function persistConnection(session: GuestSession, value: Connection) {
  const { ownerSession: _owner, busy: _busy, revoking: _revoking, ...saved } = value;
  void _owner; void _busy; void _revoking;
  durablePut("google", session.id, saved, session.expiresAt);
}
function connectionFor(session: GuestSession): Connection {
  const now = Date.now();
  pruneExpiredConnections(now);
  if (session.expiresAt <= now)
    throw new ChatError(
      "SESSION_EXPIRED",
      "This conversation has expired. Refresh the page to start again.",
      401,
    );
  let existing = connections.get(session.id);
  if (!existing) {
    const saved = durableGet<Omit<Connection, "ownerSession" | "busy" | "revoking">>("google", session.id);
    if (saved) { existing = { ...saved, ownerSession: session, busy: false }; connections.set(session.id, existing); }
  }
  if (existing) {
    existing.expiresAt = session.expiresAt;
    return existing;
  }
  if (connections.size >= GOOGLE_LIMITS.maxSessions)
    throw new ChatError(
      "GOOGLE_RATE_LIMIT",
      "Google connection is busy. Please try again shortly.",
      429,
    );
  const fresh: Connection = {
    expiresAt: session.expiresAt,
    ownerSession: session,
    generation: 0,
    consent: "not_decided",
    connection: "disconnected",
    selectedProfile: null,
    recentRequests: [],
    busy: false,
  };
  connections.set(session.id, fresh);
  return fresh;
}

export function googleStatus(session: GuestSession): GoogleStatus {
  const value = connectionFor(session);
  if (
    value.selectedProfile &&
    (!session.context.confirmed ||
      value.selectedContextVersion !== session.context.version)
  )
    value.selectedProfile = null;
  persistConnection(session, value);
  return {
    configured: googleSettings().configured,
    connection: value.connection,
    consent: value.consent,
    selectedProfile: value.selectedProfile,
    ...(value.issue ? { issue: value.issue } : {}),
  };
}

function oauthClient() {
  const settings = requireGoogleSettings();
  return new OAuth2Client({
    clientId: settings.clientId,
    clientSecret: settings.clientSecret,
    redirectUri: settings.redirectUri,
  });
}

function assertCurrent(
  session: GuestSession,
  value: Connection,
  generation: number,
) {
  if (
    connections.get(session.id) !== value ||
    value.generation !== generation ||
    session.expiresAt <= Date.now()
  )
    throw new ChatError(
      "GOOGLE_CONNECTION_CHANGED",
      "Google connection changed. Please refresh its status and try again.",
      409,
    );
}

function issue(value: Connection, error: ChatError) {
  value.issue = { code: error.code, message: error.message };
  if (error.code === "GOOGLE_RECONNECT_REQUIRED") {
    value.connection = "reconnect_required";
    value.encryptedTokens = undefined;
    value.selectedProfile = null;
  }
}

function safeGoogleError(error: unknown): ChatError {
  if (error instanceof ChatError) return error;
  const e = error as {
    response?: { status?: number; data?: { error?: string } };
    name?: string;
    code?: string;
  };
  const status = e?.response?.status;
  if (status === 401 || e?.response?.data?.error === "invalid_grant")
    return new ChatError(
      "GOOGLE_RECONNECT_REQUIRED",
      "Google authorization has expired or was revoked. Please reconnect your account.",
      401,
    );
  if (status === 403)
    return new ChatError(
      "GOOGLE_API_DENIED",
      "Google denied Business Profile access. The project may need API approval or enablement, or this account may lack permission.",
      403,
    );
  if (status === 429)
    return new ChatError(
      "GOOGLE_RATE_LIMIT",
      "Google's request quota was reached. A new project's zero quota can mean API access is not approved. Please check the project or try again later.",
      429,
    );
  if (
    e?.name === "TimeoutError" ||
    e?.name === "AbortError" ||
    e?.code === "ETIMEDOUT"
  )
    return new ChatError(
      "GOOGLE_TIMEOUT",
      "Google took too long to respond. Your conversation is preserved; please try again.",
      504,
    );
  return new ChatError(
    "GOOGLE_UNAVAILABLE",
    "Google could not complete this request. Please try again; your conversation is preserved.",
    502,
  );
}

async function bounded<T>(
  promise: Promise<T>,
  timeoutMs: number = GOOGLE_LIMITS.timeoutMs,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () =>
            reject(
              new ChatError(
                "GOOGLE_TIMEOUT",
                "Google took too long to respond. Please try again.",
                504,
              ),
            ),
          timeoutMs,
        );
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function operation<T>(
  session: GuestSession,
  work: (value: Connection, generation: number) => Promise<T>,
): Promise<T> {
  const value = connectionFor(session);
  const now = Date.now();
  value.recentRequests = value.recentRequests.filter(
    (time) => time > now - 60000,
  );
  if (value.busy || value.revoking)
    throw new ChatError(
      "GOOGLE_BUSY",
      "Wait for the current Google request to finish, then try again.",
      409,
    );
  if (
    value.recentRequests.length >= GOOGLE_LIMITS.requestsPerMinute ||
    budget.active >= GOOGLE_LIMITS.maxConcurrent
  )
    throw new ChatError(
      "GOOGLE_RATE_LIMIT",
      "Please pause briefly before making another Google request.",
      429,
    );
  value.recentRequests.push(now);
  value.busy = true;
  persistConnection(session, value);
  budget.active++;
  const generation = value.generation;
  try {
    return await bounded(
      work(value, generation),
      GOOGLE_LIMITS.operationTimeoutMs,
    );
  } catch (error) {
    const safe = safeGoogleError(error);
    if (
      value.generation === generation &&
      connections.get(session.id) === value
    ) {
      issue(value, safe);
      // Invalidate late asynchronous results after the operation timeout.
      if (safe.code === "GOOGLE_TIMEOUT") value.generation++;
    }
    throw safe;
  } finally {
    value.busy = false;
    persistConnection(session, value);
    budget.active = Math.max(0, budget.active - 1);
  }
}

export async function startGoogleConnection(
  session: GuestSession,
  contextVersion: number,
) {
  requireGoogleSettings();
  if (!session.context.confirmed || session.context.version !== contextVersion)
    throw new ChatError(
      "BUSINESS_CONFIRMATION_REQUIRED",
      "Review and confirm your current business details before connecting Google.",
      409,
    );
  if (session.busy)
    throw new ChatError(
      "GOOGLE_BUSY",
      "Please finish or stop the current reply before connecting Google.",
      409,
    );
  return operation(session, async (value, generation) => {
    const client = oauthClient();
    const { codeVerifier, codeChallenge } =
      await client.generateCodeVerifierAsync();
    assertCurrent(session, value, generation);
    if (!codeChallenge) throw new Error("PKCE unavailable");
    const state = randomBytes(32).toString("base64url");
    value.generation++;
    value.pending = {
      state,
      verifier: codeVerifier,
      expiresAt: Date.now() + GOOGLE_LIMITS.pendingTtlMs,
      contextVersion,
    };
    value.consent = "accepted";
    value.issue = undefined;
    return {
      authorizationUrl: client.generateAuthUrl({
        access_type: "offline",
        prompt: "consent select_account",
        scope: [BUSINESS_SCOPE],
        state,
        code_challenge: codeChallenge,
        code_challenge_method: CodeChallengeMethod.S256,
        include_granted_scopes: false,
      }),
    };
  });
}

function sameState(expected: string, actual: string | null) {
  if (!actual || actual.length > 200) return false;
  const left = Buffer.from(expected),
    right = Buffer.from(actual);
  return left.length === right.length && timingSafeEqual(left, right);
}

export async function finishGoogleConnection(
  session: GuestSession,
  params: URLSearchParams,
): Promise<"connected" | "cancelled" | "error"> {
  const value = connectionFor(session);
  const pending = value.pending;
  if (
    !pending ||
    pending.expiresAt <= Date.now() ||
    !sameState(pending.state, params.get("state"))
  ) {
    issue(
      value,
      new ChatError(
        "GOOGLE_INVALID_STATE",
        "This Google connection request is invalid or expired. Please start again.",
        400,
      ),
    );
    return "error";
  }
  // Consume state before exchanging the code. Replays and concurrent callbacks cannot reuse it.
  value.pending = undefined;
  persistConnection(session, value);
  if (params.has("error")) {
    issue(
      value,
      new ChatError(
        "GOOGLE_CANCELLED",
        "Google connection was cancelled. You can continue chatting or try again.",
        400,
      ),
    );
    return "cancelled";
  }
  if (
    !session.context.confirmed ||
    session.context.version !== pending.contextVersion
  ) {
    issue(
      value,
      new ChatError(
        "BUSINESS_CONFIRMATION_REQUIRED",
        "Your business details changed. Review them and connect again.",
        409,
      ),
    );
    return "error";
  }
  const code = params.get("code");
  if (!code || code.length > 4096) {
    issue(
      value,
      new ChatError(
        "GOOGLE_INVALID_CALLBACK",
        "Google did not return a usable authorization code. Please try again.",
        400,
      ),
    );
    return "error";
  }
  try {
    await operation(session, async (current, generation) => {
      const client = oauthClient();
      const { tokens } = await bounded(
        client.getToken({
          code,
          codeVerifier: pending.verifier,
          redirect_uri: requireGoogleSettings().redirectUri,
        }),
      );
      assertCurrent(session, current, generation);
      if (
        !session.context.confirmed ||
        session.context.version !== pending.contextVersion
      )
        throw new ChatError(
          "BUSINESS_CONFIRMATION_REQUIRED",
          "Your business details changed. Review them and connect again.",
          409,
        );
      if (
        !tokens.access_token ||
        !tokens.scope?.split(/\s+/).includes(BUSINESS_SCOPE)
      )
        throw new ChatError(
          "GOOGLE_SCOPE_REQUIRED",
          "Business Profile permission was not granted. You can continue chatting or reconnect and grant that permission.",
          403,
        );
      // A new account choice may be a different Google principal. Never attach
      // a prior account's refresh token to this new authorization.
      current.encryptedTokens = sealForGuest(session.id, tokens);
      current.connection = "connected";
      current.selectedProfile = null;
      current.issue = undefined;
    });
    return "connected";
  } catch {
    return "error";
  }
}

async function authorizedClient(
  session: GuestSession,
  value: Connection,
  generation: number,
) {
  requireGoogleSettings();
  if (value.connection !== "connected" || !value.encryptedTokens)
    throw new ChatError(
      "GOOGLE_RECONNECT_REQUIRED",
      "Connect your Google account to choose a Business Profile.",
      401,
    );
  let credentials: Credentials;
  try {
    credentials = openForGuest<Credentials>(session.id, value.encryptedTokens);
  } catch {
    throw new ChatError(
      "GOOGLE_RECONNECT_REQUIRED",
      "Google authorization could not be restored. Please reconnect.",
      401,
    );
  }
  const client = oauthClient();
  client.setCredentials(credentials);
  client.on("tokens", (tokens) => {
    if (
      connections.get(session.id) === value &&
      generation === value.generation
    ) {
      credentials = {
        ...credentials,
        ...tokens,
        refresh_token: tokens.refresh_token || credentials.refresh_token,
      };
      value.encryptedTokens = sealForGuest(session.id, credentials);
      persistConnection(session, value);
    }
  });
  const access = await bounded(client.getAccessToken());
  assertCurrent(session, value, generation);
  if (!access.token)
    throw new ChatError(
      "GOOGLE_RECONNECT_REQUIRED",
      "Google authorization expired. Please reconnect.",
      401,
    );
  return access.token;
}

async function googleGet(
  session: GuestSession,
  value: Connection,
  generation: number,
  url: URL,
): Promise<unknown> {
  budget.requests = (durableGet<number[]>("google-budget", "global") || budget.requests).filter((time) => time > Date.now() - 60000);
  if (budget.requests.length >= GOOGLE_LIMITS.globalRequestsPerMinute)
    throw new ChatError(
      "GOOGLE_RATE_LIMIT",
      "Google requests need a short pause. Please try again in a minute.",
      429,
    );
  budget.requests.push(Date.now());
  durablePut("google-budget", "global", budget.requests, Date.now() + 60000);
  const token = await authorizedClient(session, value, generation);
  const response = await fetch(url, {
    method: "GET",
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(GOOGLE_LIMITS.timeoutMs),
    redirect: "error",
    cache: "no-store",
  });
  assertCurrent(session, value, generation);
  if (!response.ok) {
    if (response.status === 404)
      throw new ChatError(
        "GOOGLE_NOT_FOUND",
        "That Business Profile is no longer available to this account. Choose another profile or reconnect.",
        404,
      );
    throw safeGoogleError({ response: { status: response.status } });
  }
  const body = await response.text();
  assertCurrent(session, value, generation);
  if (body.length > 3_000_000) throw new Error("Google response too large");
  return JSON.parse(body);
}

async function accounts(
  session: GuestSession,
  value: Connection,
  generation: number,
): Promise<GoogleAccountsResponse> {
  const found = new Map<string, GoogleAccountsResponse["accounts"][number]>();
  let next: string | undefined;
  const seen = new Set<string>();
  for (let page = 0; page < GOOGLE_LIMITS.maxPages; page++) {
    const url = new URL(`${ACCOUNTS_BASE}/accounts`);
    url.searchParams.set("pageSize", "20");
    if (next) url.searchParams.set("pageToken", next);
    let parsed;
    try {
      parsed = accountsPageSchema.parse(
        await googleGet(session, value, generation, url),
      );
    } catch (error) {
      const safe = safeGoogleError(error);
      if (
        !found.size ||
        !["GOOGLE_TIMEOUT", "GOOGLE_RATE_LIMIT", "GOOGLE_UNAVAILABLE"].includes(
          safe.code,
        )
      )
        throw safe;
      issue(value, safe);
      return { accounts: [...found.values()], complete: false };
    }
    for (const raw of parsed.accounts || [])
      found.set(raw.name, normalizeAccount(raw));
    next = parsed.nextPageToken;
    if (!next) return { accounts: [...found.values()], complete: true };
    if (seen.has(next)) break;
    seen.add(next);
  }
  return { accounts: [...found.values()], complete: false };
}

async function locations(
  session: GuestSession,
  value: Connection,
  generation: number,
  accountName: string,
): Promise<GoogleLocationsResponse> {
  if (!accountNameSchema.safeParse(accountName).success)
    throw new ChatError(
      "INVALID_REQUEST",
      "Choose a valid business account.",
      400,
    );
  const allowed = await accounts(session, value, generation);
  if (!allowed.accounts.some((account) => account.name === accountName))
    throw new ChatError(
      "GOOGLE_ACCOUNT_FORBIDDEN",
      "That account is not accessible through your Google connection.",
      403,
    );
  const found = new Map<string, GoogleLocationsResponse["locations"][number]>();
  let next: string | undefined;
  const seen = new Set<string>();
  for (let page = 0; page < GOOGLE_LIMITS.maxPages; page++) {
    const url = new URL(`${LOCATIONS_BASE}/${accountName}/locations`);
    url.searchParams.set("pageSize", "100");
    url.searchParams.set("readMask", "name,title,storefrontAddress,categories");
    if (next) url.searchParams.set("pageToken", next);
    let parsed;
    try {
      parsed = locationsPageSchema.parse(
        await googleGet(session, value, generation, url),
      );
    } catch (error) {
      const safe = safeGoogleError(error);
      if (
        !found.size ||
        !["GOOGLE_TIMEOUT", "GOOGLE_RATE_LIMIT", "GOOGLE_UNAVAILABLE"].includes(
          safe.code,
        )
      )
        throw safe;
      issue(value, safe);
      return { locations: [...found.values()], complete: false };
    }
    for (const raw of parsed.locations || [])
      found.set(raw.name, normalizeLocation(raw));
    next = parsed.nextPageToken;
    if (!next) return { locations: [...found.values()], complete: true };
    if (seen.has(next)) break;
    seen.add(next);
  }
  return { locations: [...found.values()], complete: false };
}

export async function listGoogleAccounts(session: GuestSession) {
  return operation(session, async (value, generation) =>
    value.connection === "demo"
      ? demoAccounts()
      : accounts(session, value, generation),
  );
}
export async function listGoogleLocations(
  session: GuestSession,
  accountName: string,
) {
  return operation(session, (value, generation) =>
    value.connection === "demo"
      ? Promise.resolve(demoLocations(accountName))
      : locations(session, value, generation, accountName),
  );
}
export async function selectGoogleProfile(
  session: GuestSession,
  accountName: string,
  locationName: string,
) {
  if (!session.context.confirmed || session.busy)
    throw new ChatError(
      "BUSINESS_CONFIRMATION_REQUIRED",
      "Finish your current reply and confirm your business details before choosing a Google profile.",
      409,
    );
  const contextVersion = session.context.version;
  if (!locationNameSchema.safeParse(locationName).success)
    throw new ChatError(
      "INVALID_REQUEST",
      "Choose a valid Business Profile.",
      400,
    );
  return operation(session, async (value, generation) => {
    if (value.connection === "demo") {
      value.selectedProfile = demoProfile(accountName, locationName);
      value.selectedContextVersion = contextVersion;
      value.issue = undefined;
      return { profile: value.selectedProfile };
    }
    const allowed = await locations(session, value, generation, accountName);
    if (!allowed.locations.some((location) => location.name === locationName))
      throw new ChatError(
        "GOOGLE_LOCATION_FORBIDDEN",
        "That Business Profile is not available in the selected account.",
        403,
      );
    const url = new URL(`${LOCATIONS_BASE}/${locationName}`);
    url.searchParams.set("readMask", READ_MASK);
    const raw = locationSchema.parse(
      await googleGet(session, value, generation, url),
    );
    if (raw.name !== locationName) throw new Error("Unexpected location");
    assertCurrent(session, value, generation);
    if (
      !session.context.confirmed ||
      session.context.version !== contextVersion
    )
      throw new ChatError(
        "BUSINESS_CONFIRMATION_REQUIRED",
        "Your business details changed. Confirm them before choosing a Google profile.",
        409,
      );
    value.selectedProfile = normalizeProfile(raw, accountName);
    value.selectedContextVersion = contextVersion;
    value.issue = undefined;
    return { profile: value.selectedProfile };
  });
}

export function declineGoogle(session: GuestSession): GoogleStatus {
  const value = connectionFor(session);
  if (value.connection === "connected")
    throw new ChatError(
      "GOOGLE_DISCONNECT_REQUIRED",
      "Disconnect Google first if you want to remove access.",
      409,
    );
  value.generation++;
  value.pending = undefined;
  value.connection = "disconnected";
  value.selectedProfile = null;
  value.encryptedTokens = undefined;
  value.consent = "declined";
  value.issue = undefined;
  return googleStatus(session);
}

export function startGoogleDemo(
  session: GuestSession,
  contextVersion: number,
): GoogleStatus {
  if (
    !session.context.confirmed ||
    session.context.version !== contextVersion ||
    session.busy
  )
    throw new ChatError(
      "BUSINESS_CONFIRMATION_REQUIRED",
      "Finish your reply and confirm your current business details before starting the demo.",
      409,
    );
  const value = connectionFor(session);
  if (value.connection === "connected" || value.revoking || value.busy)
    throw new ChatError(
      "GOOGLE_DISCONNECT_REQUIRED",
      "Finish or disconnect your current Google connection before starting the demo.",
      409,
    );
  value.generation++;
  value.pending = undefined;
  value.encryptedTokens = undefined;
  value.selectedProfile = null;
  value.connection = "demo";
  value.consent = "not_decided";
  value.issue = undefined;
  return googleStatus(session);
}

export async function disconnectGoogle(
  session: GuestSession,
): Promise<GoogleStatus> {
  const value = connectionFor(session);
  if (value.revoking) return googleStatus(session);
  let token: string | undefined;
  try {
    if (value.encryptedTokens) {
      const credentials = openForGuest<Credentials>(
        session.id,
        value.encryptedTokens,
      );
      token =
        credentials.refresh_token || credentials.access_token || undefined;
    }
  } catch {
    /* Local deletion still completes if stored credentials cannot be read. */
  }
  value.generation++;
  const generation = value.generation;
  value.encryptedTokens = undefined;
  value.pending = undefined;
  value.selectedProfile = null;
  value.connection = "disconnected";
  value.consent = "not_decided";
  value.issue = undefined;
  persistConnection(session, value);
  durableDelete("analysis", session.id);
  clearGoogleAnalysisHistory(session);
  if (token) {
    value.revoking = true;
    try {
      await bounded(oauthClient().revokeToken(token));
    } catch {
      if (value.generation === generation)
        issue(
          value,
          new ChatError(
            "GOOGLE_REVOCATION_UNCONFIRMED",
            "Google is disconnected here. We could not confirm revocation; you can also remove this app in your Google Account permissions.",
            502,
          ),
        );
    } finally {
      value.revoking = false;
    }
  }
  return googleStatus(session);
}

/** Revalidate the selected account/location against the current authorization before reading evidence. */
export async function retrieveGoogleEvidence(session: GuestSession, signal: AbortSignal, onStage?: (stage: "reviews" | "photos") => void) {
  const { readGoogleEvidence } = await import("./evidence");
  return operation(session, async (value, generation) => {
    const profile = googleStatus(session).selectedProfile;
    if (value.connection !== "connected" || profile?.source !== "google") throw new ChatError("GOOGLE_PROFILE_REQUIRED", "Select an authorized Google Business Profile before analysis.", 409);
    const allowed = await locations(session, value, generation, profile.accountName);
    if (!allowed.locations.some(location => location.name === profile.name)) throw new ChatError("GOOGLE_LOCATION_FORBIDDEN", "This profile is no longer accessible through your account.", 403);
    const result = await readGoogleEvidence(`${profile.accountName}/${profile.name}`, url => googleGet(session, value, generation, url), signal, onStage);
    assertCurrent(session, value, generation);
    if (googleStatus(session).selectedProfile !== profile) throw new ChatError("GOOGLE_CONNECTION_CHANGED", "The selected profile changed. Start analysis again.", 409);
    return result;
  });
}
