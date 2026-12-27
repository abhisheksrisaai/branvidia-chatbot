import { expect, test } from "@playwright/test";
import { emptyContext } from "./chat-fixtures";

test.beforeEach(async ({ page }) => {
  await page.route("**/api/analysis", route=>route.fulfill({json:{status:"idle",stage:null,report:null}}));
  await page.addInitScript(() => {
    const state = window as typeof window & { __voiceMicCalls?: number; __voiceDenied?: boolean };
    state.__voiceMicCalls = 0;
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
      configurable: true,
      value: async () => {
        state.__voiceMicCalls!++;
        if (state.__voiceDenied) throw new DOMException("Permission denied", "NotAllowedError");
        return { getTracks: () => [{ stop() {} }] } as unknown as MediaStream;
      },
    });
    class FakeRecorder {
      static isTypeSupported(type: string) { return type === "audio/webm;codecs=opus"; }
      state = "inactive";
      mimeType = "audio/webm;codecs=opus";
      ondataavailable: ((event: { data: Blob }) => void) | null = null;
      onstop: (() => void) | null = null;
      constructor() {}
      start() { this.state = "recording"; }
      stop() {
        this.state = "inactive";
        this.ondataavailable?.({ data: new Blob([new Uint8Array(320)], { type: this.mimeType }) });
        this.onstop?.();
      }
    }
    Object.defineProperty(window, "MediaRecorder", { configurable: true, value: FakeRecorder });
    class FakeAudio {
      currentTime = 0;
      onended: (() => void) | null = null;
      onerror: (() => void) | null = null;
      async play() {}
      pause() {}
    }
    Object.defineProperty(window, "Audio", { configurable: true, value: FakeAudio });
  });
});

test("voice stays off until requested, then uses the shared conversation and shows a transcript", async ({ page }) => {
  let messages: { id: string; role: string; text: string }[] = [];
  await page.route("**/api/session", (route) => route.fulfill({
    json: { messages, context: emptyContext, availability: { chat: true, voice: true, voiceMaxAudioSeconds: 15, provider: "Cloudflare Workers AI" } },
  }));
  let requestType = "";
  let requestBytes = 0;
  let correctedTranscript = "";
  await page.route("**/api/voice/transcribe", async (route) => {
    requestType = route.request().headers()["content-type"] || "";
    requestBytes = route.request().postDataBuffer()?.byteLength || 0;
    await route.fulfill({ json: { transcript: "Tell me about nucleus." } });
  });
  await page.route("**/api/voice/turn", async (route) => {
    correctedTranscript = route.request().postDataJSON().transcript;
    messages = [
      { id: "voice-user", role: "user", text: correctedTranscript },
      { id: "voice-assistant", role: "assistant", text: "Neuclias is Branvidia’s website assistant subscription." },
    ];
    await route.fulfill({ json: { transcript: messages[0].text, reply: messages[1].text, audioBase64: "AQID", audioContentType: "audio/mpeg", speechUnavailable: false, maxAudioSeconds: 15 } });
  });
  await page.goto("/workspace");
  const launch = page.getByRole("button", { name: "Start voice conversation" });
  await expect(launch).toBeEnabled();
  await launch.click();
  const panel = page.getByRole("region", { name: "Voice conversation" });
  await expect(panel).toContainText("Your recording is sent to Cloudflare for transcription");
  expect(await page.evaluate(() => (window as typeof window & { __voiceMicCalls?: number }).__voiceMicCalls)).toBe(0);
  await panel.getByRole("button", { name: "Start speaking" }).click();
  await expect(panel).toContainText("up to 15 seconds");
  await expect(panel.getByLabel("Recording duration")).toHaveText(/0:\d{2}/);
  await panel.getByRole("button", { name: "Stop & review recording" }).click();
  await expect(panel.getByLabel("Review or correct what I heard")).toHaveValue("Tell me about nucleus.");
  await expect(panel).toContainText("This preview has not been sent to the assistant");
  expect(correctedTranscript).toBe("");
  await panel.getByLabel("Review or correct what I heard").fill("Tell me about Neuclias.");
  await panel.getByRole("button", { name: "Send to assistant" }).click();
  await expect(panel).toContainText("You said");
  await expect(panel).toContainText("Neuclias is Branvidia’s website assistant subscription.");
  await expect(page.getByText("Neuclias is Branvidia’s website assistant subscription.", { exact: true })).toBeVisible();
  await expect(panel.getByRole("button", { name: "Interrupt and speak" })).toBeVisible();
  await panel.getByRole("button", { name: "Interrupt and speak" }).click();
  await expect(panel).toContainText("up to 15 seconds");
  expect(await page.evaluate(() => (window as typeof window & { __voiceMicCalls?: number }).__voiceMicCalls)).toBe(2);
  await panel.getByRole("button", { name: "Cancel" }).click();
  expect(requestType).toBe("audio/webm");
  expect(requestBytes).toBeGreaterThan(256);
  expect(correctedTranscript).toBe("Tell me about Neuclias.");
  expect(await page.evaluate(() => (window as typeof window & { __voiceMicCalls?: number }).__voiceMicCalls)).toBe(2);
});

test("microphone denial shows a recovery path and does not send audio", async ({ page }) => {
  await page.addInitScript(() => { (window as typeof window & { __voiceDenied?: boolean }).__voiceDenied = true; });
  await page.route("**/api/session", (route) => route.fulfill({
    json: { messages: [], context: emptyContext, availability: { chat: true, voice: true } },
  }));
  let requests = 0;
  await page.route("**/api/voice/turn", async (route) => { requests++; await route.fulfill({ status: 500, json: { error: { message: "Unexpected request" } } }); });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Start voice conversation" }).click();
  const panel = page.getByRole("region", { name: "Voice conversation" });
  await panel.getByRole("button", { name: "Start speaking" }).click();
  await expect(panel.getByRole("alert")).toContainText("Microphone access was denied or unavailable");
  expect(requests).toBe(0);
});
