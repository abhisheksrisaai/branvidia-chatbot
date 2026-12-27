/** Bounded synthetic Nova-3 check: transcribe one short Aura-generated speech clip. */
import assert from "node:assert/strict";

const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
const token = process.env.CLOUDFLARE_API_TOKEN;
if (!accountId || !token) {
  console.error("BLOCKED: configure Cloudflare credentials in .env.local first.");
  process.exit(2);
}
assert.match(accountId, /^[a-f0-9]{32}$/i, "Invalid Cloudflare Account ID format");
const base = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run`;
const generated = await fetch(`${base}/@cf/deepgram/aura-1`, {
  method: "POST",
  headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
  body: JSON.stringify({ text: "The local fruit shop sells oranges.", speaker: "luna" }),
  signal: AbortSignal.timeout(30000),
});
assert.ok(generated.ok, `Aura returned HTTP ${generated.status}`);
const audio = Buffer.from(await generated.arrayBuffer());
assert.ok(audio.length > 1000);
const contentType = generated.headers.get("content-type") || "audio/mpeg";
const transcriptionUrl = new URL(`${base}/@cf/deepgram/nova-3`);
transcriptionUrl.searchParams.set("detect_language", "true");
transcriptionUrl.searchParams.set("punctuate", "true");
const transcription = await fetch(transcriptionUrl, {
  method: "POST",
  headers: { Authorization: `Bearer ${token}`, "Content-Type": contentType },
  body: audio,
  signal: AbortSignal.timeout(30000),
});
const transcriptionBody = await transcription.text();
assert.ok(transcription.ok, `Nova-3 returned HTTP ${transcription.status}: ${transcriptionBody}`);
const payload = JSON.parse(transcriptionBody);
const text = payload.result?.text || payload.result?.results?.channels?.[0]?.alternatives?.[0]?.transcript || payload.text || "";
assert.match(text.toLowerCase(), /fruit/);
assert.match(text.toLowerCase(), /orange/);
console.log(JSON.stringify({ status: "PASS", models: ["@cf/deepgram/aura-1", "@cf/deepgram/nova-3"], inputAudioBytes: audio.length, transcript: text }));
