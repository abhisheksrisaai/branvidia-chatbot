import { randomUUID } from "node:crypto";
import type { GuestSession } from "@/server/chat/store";
import { ChatError } from "@/server/chat/store";
import { startTurn } from "@/server/chat/service";
import { voiceSettings } from "./settings";
import { durableGet, durablePut } from "@/server/storage/durable";

const globalState = globalThis as typeof globalThis & {
  __branvidiaVoiceBudget?: Map<
    string,
    { transcription: number[]; response: number[] }
  >;
};
const budget = (globalState.__branvidiaVoiceBudget ??= new Map<
  string,
  { transcription: number[]; response: number[] }
>());

function reserveVoiceRequest(
  session: GuestSession,
  kind: "transcription" | "response",
  now = Date.now(),
) {
  const settings = voiceSettings();
  const entry = budget.get(session.id) ??
    durableGet<{ transcription: number[]; response: number[] }>(
      "voice-budget",
      session.id,
    ) ?? { transcription: [], response: [] };
  const recent = entry[kind].filter((at) => at > now - 60_000);
  if (recent.length >= settings.maxVoiceTurnsPerMinute)
    throw new ChatError(
      "VOICE_RATE_LIMIT",
      "Voice is taking a short break. Please wait a moment or continue by text.",
      429,
    );
  recent.push(now);
  entry[kind] = recent;
  budget.set(session.id, entry);
  durablePut(
    "voice-budget",
    session.id,
    entry,
    Math.min(session.expiresAt, now + 60_000),
  );
  if (budget.size > 500) {
    for (const [id, requests] of budget)
      if (
        ![...requests.transcription, ...requests.response].some(
          (at) => at > now - 60_000,
        )
      )
        budget.delete(id);
  }
}

function cloudflareEndpoint(model: string) {
  const settings = voiceSettings();
  if (
    !settings.accountId ||
    !/^[a-f0-9]{32}$/i.test(settings.accountId) ||
    !settings.apiToken
  )
    throw new ChatError(
      "VOICE_UNAVAILABLE",
      "Voice is unavailable because its server connection is not configured.",
      503,
    );
  return {
    url: `https://api.cloudflare.com/client/v4/accounts/${settings.accountId}/ai/run/${model}`,
    token: settings.apiToken,
  };
}

async function transcribe(
  audio: Uint8Array,
  mediaType: string,
  signal: AbortSignal,
) {
  const settings = voiceSettings();
  const endpoint = cloudflareEndpoint(settings.transcriptionModel);
  const timeout = AbortSignal.timeout(settings.transcriptionTimeoutMs);
  const url = new URL(endpoint.url);
  url.searchParams.set("detect_language", "true");
  url.searchParams.set("punctuate", "true");
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${endpoint.token}`,
        "Content-Type": mediaType,
      },
      body: new Blob([Buffer.from(audio)], { type: mediaType }),
      signal: AbortSignal.any([signal, timeout]),
    });
  } catch {
    throw new ChatError(
      "VOICE_TRANSCRIPTION_FAILED",
      timeout.aborted
        ? "Speech transcription took too long. Please try again."
        : "Speech transcription could not connect. Please try again or use text.",
      timeout.aborted ? 504 : 502,
    );
  }
  if (!response.ok)
    throw new ChatError(
      response.status === 429
        ? "VOICE_RATE_LIMIT"
        : "VOICE_TRANSCRIPTION_FAILED",
      response.status === 429
        ? "Speech service is busy. Please try again shortly."
        : "Speech transcription could not complete. Please try again or use text.",
      response.status === 429 ? 429 : 502,
    );
  const value = (await response.json().catch(() => null)) as {
    result?: {
      text?: unknown;
      results?: { channels?: { alternatives?: { transcript?: unknown }[] }[] };
    };
    results?: { channels?: { alternatives?: { transcript?: unknown }[] }[] };
    text?: unknown;
  } | null;
  const nested =
    value?.result?.results?.channels?.[0]?.alternatives?.[0]?.transcript ??
    value?.results?.channels?.[0]?.alternatives?.[0]?.transcript;
  const candidate = value?.result?.text ?? nested ?? value?.text;
  const text = typeof candidate === "string" ? candidate.trim() : "";
  if (!text)
    throw new ChatError(
      "VOICE_EMPTY_TRANSCRIPT",
      "I could not hear a clear phrase. Please try again or type your message.",
      422,
    );
  if (text.length > 2000)
    throw new ChatError(
      "VOICE_TRANSCRIPT_TOO_LONG",
      "That voice message was too long. Please try a shorter message.",
      413,
    );
  return text;
}

async function speak(text: string, signal: AbortSignal) {
  const settings = voiceSettings();
  const endpoint = cloudflareEndpoint(settings.speechModel);
  const timeout = AbortSignal.timeout(settings.speechTimeoutMs);
  const response = await fetch(endpoint.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${endpoint.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ text, speaker: settings.speaker, encoding: "mp3" }),
    signal: AbortSignal.any([signal, timeout]),
  });
  if (!response.ok) throw new Error("Speech synthesis failed");
  const audio = new Uint8Array(await response.arrayBuffer());
  if (audio.length < 100 || audio.length > 5 * 1024 * 1024)
    throw new Error("Speech output was outside safe bounds");
  return audio;
}

export async function transcribeVoiceTurn({
  session,
  audio,
  mediaType,
  signal,
  transcribeAudio = transcribe,
}: {
  session: GuestSession;
  audio: Uint8Array;
  mediaType: string;
  signal: AbortSignal;
  transcribeAudio?: typeof transcribe;
}) {
  const settings = voiceSettings();
  if (session.busy)
    throw new ChatError(
      "CONFLICT",
      "Finish the current reply before starting another voice turn.",
      409,
    );
  reserveVoiceRequest(session, "transcription");
  const transcript = await transcribeAudio(audio, mediaType, signal);
  return { transcript, maxAudioSeconds: settings.maxAudioSeconds };
}

export async function respondToVoiceTranscript({
  session,
  transcript: rawTranscript,
  signal,
  synthesize = speak,
}: {
  session: GuestSession;
  transcript: string;
  signal: AbortSignal;
  synthesize?: typeof speak;
}) {
  const settings = voiceSettings();
  if (session.busy)
    throw new ChatError(
      "CONFLICT",
      "Finish the current reply before starting another voice turn.",
      409,
    );
  reserveVoiceRequest(session, "response");
  const transcript = rawTranscript.trim();
  if (!transcript || transcript.length > 2000)
    throw new ChatError(
      "INVALID_TRANSCRIPT",
      "Please check the transcript and keep it under 2,000 characters.",
      400,
    );
  const turn = startTurn({
    session,
    message: transcript,
    requestId: randomUUID(),
    signal,
    channel: "voice",
  });
  let reply = "";
  let context = session.context;
  for await (const event of turn.events) {
    if (event.type === "text") reply += event.text;
    else if (event.type === "context") context = event.context;
    else if (event.type === "error")
      throw new ChatError(
        event.code,
        event.message,
        event.code === "RATE_LIMIT" ? 429 : 502,
      );
  }
  if (!reply.trim())
    throw new ChatError(
      "VOICE_REPLY_FAILED",
      "The assistant could not finish a reply. Please try text instead.",
      502,
    );
  let audioBase64: string | null = null;
  let speechUnavailable = false;
  try {
    const audioOut = await synthesize(
      Array.from(reply).slice(0, settings.maxSpeechCharacters).join(""),
      signal,
    );
    audioBase64 = Buffer.from(audioOut).toString("base64");
  } catch {
    if (signal.aborted)
      throw new ChatError("VOICE_CANCELLED", "Voice turn stopped.", 499);
    speechUnavailable = true;
  }
  return {
    transcript,
    reply,
    context,
    audioBase64,
    speechUnavailable,
    audioContentType: audioBase64 ? "audio/mpeg" : null,
    maxAudioSeconds: settings.maxAudioSeconds,
  };
}

export async function runVoiceTurn({
  session,
  audio,
  mediaType,
  signal,
  transcribeAudio = transcribe,
  synthesize = speak,
}: {
  session: GuestSession;
  audio: Uint8Array;
  mediaType: string;
  signal: AbortSignal;
  transcribeAudio?: typeof transcribe;
  synthesize?: typeof speak;
}) {
  const { transcript } = await transcribeVoiceTurn({
    session,
    audio,
    mediaType,
    signal,
    transcribeAudio,
  });
  return respondToVoiceTranscript({ session, transcript, signal, synthesize });
}
