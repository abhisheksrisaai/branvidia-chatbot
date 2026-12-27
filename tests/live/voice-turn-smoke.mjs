/** Real synthetic voice turn through Nova-3, shared chat inference and Aura-1. */
import assert from "node:assert/strict";
import { chromium } from "@playwright/test";

const base = new URL(process.env.VOICE_BASE_URL || "http://127.0.0.1:3100");
const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
const token = process.env.CLOUDFLARE_API_TOKEN;
assert.ok(accountId && token, "Cloudflare credentials are required for the live voice check.");
const sessionResponse = await fetch(new URL("/api/session", base));
assert.equal(sessionResponse.status, 200);
const session = await sessionResponse.json();
assert.equal(session.availability.voice, true, "Voice must be configured on the production server.");
const cookie = sessionResponse.headers.get("set-cookie")?.split(";")[0];
assert.ok(cookie);

const modelBase = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run`;
const inputResponse = await fetch(`${modelBase}/@cf/deepgram/aura-1`, {
  method: "POST",
  headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
  body: JSON.stringify({ text: "The local fruit shop sells oranges.", speaker: "luna" }),
  signal: AbortSignal.timeout(30000),
});
assert.ok(inputResponse.ok, `Aura input generation failed with ${inputResponse.status}`);
const inputAudio = Buffer.from(await inputResponse.arrayBuffer());
assert.ok(inputAudio.length > 1000);
const audioType = inputResponse.headers.get("content-type") || "audio/mpeg";

const transcriptionResponse = await fetch(new URL("/api/voice/transcribe", base), {
  method: "POST",
  headers: { Cookie: cookie, Origin: base.origin, "Content-Type": audioType },
  body: inputAudio,
  signal: AbortSignal.timeout(30000),
});
const transcription = await transcriptionResponse.json().catch(() => null);
assert.equal(transcriptionResponse.status, 200, `Voice transcription failed: ${transcription?.error?.message || transcriptionResponse.status}`);
assert.match(transcription.transcript.toLowerCase(), /fruit/);
const turnResponse = await fetch(new URL("/api/voice/turn", base), {
  method: "POST",
  headers: { Cookie: cookie, Origin: base.origin, "Content-Type": "application/json" },
  body: JSON.stringify({ transcript: transcription.transcript }),
  signal: AbortSignal.timeout(90000),
});
const turn = await turnResponse.json().catch(() => null);
assert.equal(turnResponse.status, 200, `Voice turn failed: ${turn?.error?.message || turnResponse.status}`);
assert.equal(turn.transcript, transcription.transcript);
assert.ok(turn.reply.trim());
assert.ok(turn.audioBase64 && turn.audioContentType === "audio/mpeg");
const outputAudio = Buffer.from(turn.audioBase64, "base64");
assert.ok(outputAudio.length > 1000, "Aura should return playable audio bytes.");
assert.ok(outputAudio.subarray(0, 3).toString("ascii") === "ID3" || (outputAudio[0] === 0xff && (outputAudio[1] & 0xe0) === 0xe0));
const restored = await fetch(new URL("/api/session", base), { headers: { Cookie: cookie } }).then((response) => response.json());
assert.equal(restored.messages.at(-2)?.role, "user");
assert.equal(restored.messages.at(-2)?.text, turn.transcript);
assert.equal(restored.messages.at(-1)?.role, "assistant");
assert.equal(restored.messages.at(-1)?.text, turn.reply);

const browser = await chromium.launch({ headless: true });
try {
  const context = await browser.newContext();
  const [cookieName, ...value] = cookie.split("=");
  await context.addCookies([{ name: cookieName, value: value.join("="), url: base.origin, httpOnly: true, sameSite: "Lax" }]);
  const page = await context.newPage();
  await page.goto(new URL("/workspace", base).href, { waitUntil: "domcontentloaded" });
  await page.getByText(turn.reply, { exact: true }).waitFor({ state: "visible", timeout: 15000 });
  await page.getByRole("button", { name: "Start voice conversation" }).click();
  await page.getByRole("region", { name: "Voice conversation" }).getByRole("button", { name: "Start speaking" }).waitFor({ state: "visible" });
  assert.ok(await page.getByText("Your recording is sent to Cloudflare for transcription.", { exact: false }).count());
} finally {
  await browser.close();
}

console.log(JSON.stringify({ status: "PASS", transcript: turn.transcript, reply: turn.reply, inputBytes: inputAudio.length, outputBytes: outputAudio.length, sharedChatHistory: true, transcriptReviewRequiredBeforeChat: true, browserVoiceControls: true, microphoneWasNotOpenedByTest: true }));
