import { afterEach, describe, expect, it, vi } from "vitest";
import { resolveSession } from "../../src/server/chat/store";

const startTurn = vi.hoisted(() => vi.fn());
vi.mock("../../src/server/chat/service", () => ({ startTurn }));
import { respondToVoiceTranscript, runVoiceTurn, transcribeVoiceTurn } from "../../src/server/voice/service";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  startTurn.mockReset();
});

function setup() {
  vi.stubEnv("CLOUDFLARE_ACCOUNT_ID", "a".repeat(32));
  vi.stubEnv("CLOUDFLARE_API_TOKEN", "test-only-token");
  startTurn.mockReturnValue({ events: (async function* () {
    yield { type: "text", text: "Hello from the assistant." };
    yield { type: "done" };
  })() });
  const audio = new Uint8Array([1, 2, 3]);
  const session = resolveSession(undefined, true);
  return { audio, session };
}

describe("voice conversation server boundary", () => {
  it("uses the customer-corrected transcript as the shared chat message", async () => {
    const { session } = setup();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(new Uint8Array(120).fill(1), { status: 200 })));
    const result = await respondToVoiceTranscript({
      session,
      transcript: "  Tell me about Neuclias.  ",
      signal: new AbortController().signal,
    });
    expect(result.transcript).toBe("Tell me about Neuclias.");
    expect(startTurn).toHaveBeenCalledWith(expect.objectContaining({ message: "Tell me about Neuclias.", channel: "voice" }));
  });

  it("bounds transcription per guest session without sharing the budget with another guest", async () => {
    const { audio, session } = setup();
    const other = resolveSession(undefined, true);
    const transcribeAudio = async () => "A short synthetic request.";
    const signal = new AbortController().signal;
    for (let index = 0; index < 5; index++)
      await transcribeVoiceTurn({ session, audio, mediaType: "audio/mpeg", signal, transcribeAudio });
    await expect(transcribeVoiceTurn({ session, audio, mediaType: "audio/mpeg", signal, transcribeAudio }))
      .rejects.toMatchObject({ code: "VOICE_RATE_LIMIT", status: 429 });
    await expect(transcribeVoiceTurn({ session: other, audio, mediaType: "audio/mpeg", signal, transcribeAudio }))
      .resolves.toMatchObject({ transcript: "A short synthetic request." });
  });

  it("transcribes ephemeral audio, delegates to the shared chat turn, and returns generated speech", async () => {
    const { audio, session } = setup();
    const fetch = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ result: { text: "Tell me about Neuclias." } }), { status: 200 }))
      .mockResolvedValueOnce(new Response(new Uint8Array([0xff, 0xfb, ...new Array(118).fill(1)]), { status: 200 }));
    vi.stubGlobal("fetch", fetch);
    const result = await runVoiceTurn({ session, audio, mediaType: "audio/mpeg", signal: new AbortController().signal });
    expect(result).toMatchObject({ transcript: "Tell me about Neuclias.", reply: "Hello from the assistant.", audioContentType: "audio/mpeg", speechUnavailable: false });
    expect(Buffer.from(result.audioBase64!, "base64")).toEqual(Buffer.from([0xff, 0xfb, ...new Array(118).fill(1)]));
    expect(startTurn).toHaveBeenCalledWith(expect.objectContaining({ session, message: "Tell me about Neuclias.", channel: "voice" }));
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(String(fetch.mock.calls[0][0])).toContain("detect_language=true");
    expect(fetch.mock.calls[0][1]).toMatchObject({ headers: expect.objectContaining({ "Content-Type": "audio/mpeg" }) });
    expect(new Uint8Array(await (fetch.mock.calls[0][1]!.body as Blob).arrayBuffer())).toEqual(audio);
    expect(JSON.stringify(session.messages)).not.toContain("Tell me about Neuclias.");
  });

  it("keeps a usable text answer if speech synthesis fails", async () => {
    const { audio, session } = setup();
    const fetch = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({ text: "Hello." }), { status: 200 })).mockResolvedValueOnce(new Response("failed", { status: 503 }));
    vi.stubGlobal("fetch", fetch);
    const result = await runVoiceTurn({ session, audio, mediaType: "audio/mpeg", signal: new AbortController().signal });
    expect(result).toMatchObject({ transcript: "Hello.", reply: "Hello from the assistant.", audioBase64: null, speechUnavailable: true });
  });

  it("does not call chat for a blank transcription", async () => {
    const { audio, session } = setup();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ result: { text: "  " } }), { status: 200 })));
    await expect(runVoiceTurn({ session, audio, mediaType: "audio/mpeg", signal: new AbortController().signal })).rejects.toThrow("could not hear a clear phrase");
    expect(startTurn).not.toHaveBeenCalled();
  });

  it("reads Nova-3 channel/alternative transcript responses", async () => {
    const { audio, session } = setup();
    const fetch = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ result: { results: { channels: [{ alternatives: [{ transcript: "Tell me about Neuclias." }] }] } } }), { status: 200 }))
      .mockResolvedValueOnce(new Response(new Uint8Array(120).fill(1), { status: 200 }));
    vi.stubGlobal("fetch", fetch);
    const result = await runVoiceTurn({ session, audio, mediaType: "audio/mpeg", signal: new AbortController().signal });
    expect(result.transcript).toBe("Tell me about Neuclias.");
  });
});
