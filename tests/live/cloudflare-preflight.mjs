/** One bounded synthetic request to verify Workers AI access and model output. */
import assert from "node:assert/strict";

const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
const token = process.env.CLOUDFLARE_API_TOKEN;
const model = process.env.AI_CHAT_MODEL || "@cf/google/gemma-4-26b-a4b-it";
if (!accountId || !token) {
  console.error("BLOCKED: configure Cloudflare credentials in .env.local first.");
  process.exit(2);
}
assert.match(accountId, /^[a-f0-9]{32}$/i, "Invalid Account ID format");
assert.match(model, /^@cf\/[a-z0-9][a-z0-9./_-]{0,119}$/);

const response = await fetch(
  `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/v1/chat/completions`,
  {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: "user",
          content:
            "Synthetic connectivity test. Reply in one sentence: a local fruit shop sells fruit boxes to families. Do not invent a price.",
        },
      ],
      max_tokens: 512,
    }),
    signal: AbortSignal.timeout(30000),
  },
);
if (!response.ok) {
  console.error(`FAIL: Workers AI returned HTTP ${response.status}.`);
  process.exit(1);
}
const data = await response.json();
const answer = data.choices?.[0]?.message?.content;
if (!(typeof answer === "string" && answer.trim())) {
  console.error(
    JSON.stringify({
      status: "FAIL",
      reason: "Empty model response",
      responseKeys: Object.keys(data),
      choiceCount: data.choices?.length ?? null,
      finishReason: data.choices?.[0]?.finish_reason ?? null,
      messageKeys: Object.keys(data.choices?.[0]?.message ?? {}),
      usage: data.usage ?? null,
    }),
  );
  process.exit(1);
}
console.log(
  JSON.stringify({
    status: "PASS",
    model,
    answer,
    usage: data.usage ?? null,
  }),
);
