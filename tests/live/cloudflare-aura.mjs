/** One short, synthetic text-to-speech request. No microphone or customer data. */
import assert from "node:assert/strict";

const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
const token = process.env.CLOUDFLARE_API_TOKEN;
if (!accountId || !token) {
  console.error("BLOCKED: configure Cloudflare credentials in .env.local first.");
  process.exit(2);
}
assert.match(accountId, /^[a-f0-9]{32}$/i, "Invalid Account ID format");
const response = await fetch(
  `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/@cf/deepgram/aura-1`,
  {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      text: "Hello. This is a synthetic voice test for a fruit shop.",
      speaker: "luna",
    }),
    signal: AbortSignal.timeout(30000),
  },
);
if (!response.ok) {
  console.error(`FAIL: Aura returned HTTP ${response.status}.`);
  process.exit(1);
}
const bytes = Buffer.from(await response.arrayBuffer());
assert.ok(bytes.length > 1000, "Aura returned too little audio data");
const hasId3 = bytes.subarray(0, 3).toString("ascii") === "ID3";
const hasMpegFrame = bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0;
assert.ok(hasId3 || hasMpegFrame, "Aura response is not an MP3 stream");
console.log(
  JSON.stringify({
    status: "PASS",
    model: "@cf/deepgram/aura-1",
    bytes: bytes.length,
    contentType: response.headers.get("content-type"),
    playback: "not assessed",
  }),
);
