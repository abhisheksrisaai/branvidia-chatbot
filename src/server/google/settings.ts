import { ChatError } from "@/server/chat/store";

export const BUSINESS_SCOPE = "https://www.googleapis.com/auth/business.manage";
export const GOOGLE_LIMITS = {
  pendingTtlMs: 10 * 60 * 1000,
  timeoutMs: 12000,
  maxPages: 10,
  requestsPerMinute: 20,
  maxSessions: 500,
  operationTimeoutMs: 45000,
  maxConcurrent: 8,
  globalRequestsPerMinute: 120,
} as const;

export function googleSettings() {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  const encryption = process.env.GOOGLE_TOKEN_ENCRYPTION_KEY?.trim();
  let origin: string | undefined;
  try {
    const url = new URL(process.env.APP_URL || "http://localhost:3000");
    if (
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash &&
      url.pathname === "/" &&
      (url.protocol === "https:" ||
        (url.protocol === "http:" &&
          ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)))
    )
      origin = url.origin;
  } catch {
    /* Invalid configuration is reported without values. */
  }
  const key =
    encryption && /^[A-Za-z0-9+/]{43}=$/.test(encryption)
      ? Buffer.from(encryption, "base64")
      : undefined;
  const configured = Boolean(
    origin &&
    clientId?.endsWith(".apps.googleusercontent.com") &&
    clientSecret &&
    key?.length === 32,
  );
  return {
    configured,
    clientId,
    clientSecret,
    key,
    origin,
    redirectUri: origin ? `${origin}/api/google/callback` : undefined,
  };
}

export function requireGoogleSettings() {
  const settings = googleSettings();
  if (
    !settings.configured ||
    !settings.clientId ||
    !settings.clientSecret ||
    !settings.key ||
    !settings.origin ||
    !settings.redirectUri
  )
    throw new ChatError(
      "GOOGLE_NOT_CONFIGURED",
      "Google connection is not configured yet. You can continue chatting without it.",
      503,
    );
  return settings as typeof settings & {
    clientId: string;
    clientSecret: string;
    key: Buffer;
    origin: string;
    redirectUri: string;
  };
}
