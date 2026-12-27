function integer(
  name: string,
  fallback: number,
  min: number,
  max: number,
): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max)
    throw new Error(`Invalid chat configuration: ${name}.`);
  return value;
}

export type ChatProvider = "cloudflare" | "openai";

function chatProvider(): ChatProvider {
  const provider = process.env.AI_CHAT_PROVIDER?.trim() || "cloudflare";
  if (provider !== "cloudflare" && provider !== "openai")
    throw new Error("Invalid chat configuration: AI_CHAT_PROVIDER.");
  return provider;
}

export function chatSettings() {
  const provider = chatProvider();
  const model =
    process.env.AI_CHAT_MODEL?.trim() ||
    (provider === "cloudflare" ? "@cf/google/gemma-4-26b-a4b-it" : "gpt-6-luna");
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  return {
    provider,
    model,
    apiKey: process.env.OPENAI_API_KEY?.trim(),
    cloudflareAccountId: accountId,
    cloudflareApiToken: process.env.CLOUDFLARE_API_TOKEN?.trim(),
    timeoutMs: integer("CHAT_TIMEOUT_MS", 45000, 1000, 50000),
    maxOutputTokens: integer("CHAT_MAX_OUTPUT_TOKENS", 900, 128, 3000),
    sessionTtlMs: integer("CHAT_SESSION_TTL_SECONDS", 3600, 60, 86400) * 1000,
    maxSessions: integer("CHAT_MAX_SESSIONS", 500, 10, 5000),
    maxMessages: integer("CHAT_MAX_MESSAGES", 60, 4, 100),
    requestsPerMinute: integer("CHAT_REQUESTS_PER_MINUTE", 12, 1, 60),
    globalRequestsPerMinute: integer(
      "CHAT_GLOBAL_REQUESTS_PER_MINUTE",
      60,
      1,
      300,
    ),
    maxConcurrent: integer("CHAT_MAX_CONCURRENT", 8, 1, 30),
  };
}
