import { chatSettings } from "@/server/chat/settings";

function integer(name: string, fallback: number, min: number, max: number) {
  const raw = process.env[name];
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max)
    throw new Error(`Invalid voice configuration: ${name}.`);
  return value;
}

export function voiceSettings() {
  const chat = chatSettings();
  const speaker = process.env.AI_VOICE_SPEAKER?.trim() || "luna";
  if (!new Set(["angus", "asteria", "arcas", "orion", "orpheus", "athena", "luna", "zeus", "perseus", "helios", "hera", "stella"]).has(speaker))
    throw new Error("Invalid voice configuration: AI_VOICE_SPEAKER.");
  return {
    accountId: chat.cloudflareAccountId,
    apiToken: chat.cloudflareApiToken,
    transcriptionModel: "@cf/deepgram/nova-3",
    speechModel: "@cf/deepgram/aura-1",
    speaker,
    maxAudioBytes: integer("VOICE_MAX_AUDIO_BYTES", 4 * 1024 * 1024, 32768, 12 * 1024 * 1024),
    maxAudioSeconds: integer("VOICE_MAX_AUDIO_SECONDS", 30, 5, 90),
    maxSpeechCharacters: integer("VOICE_MAX_SPEECH_CHARACTERS", 1600, 200, 4000),
    maxVoiceTurnsPerMinute: integer("VOICE_TURNS_PER_MINUTE", 5, 1, 20),
    transcriptionTimeoutMs: integer("VOICE_TRANSCRIPTION_TIMEOUT_MS", 20000, 1000, 30000),
    speechTimeoutMs: integer("VOICE_SPEECH_TIMEOUT_MS", 20000, 1000, 30000),
  };
}

export const supportedAudioTypes = new Set([
  "audio/webm",
  "audio/mp4",
  "audio/mpeg",
  "audio/wav",
  "audio/ogg",
  "audio/aac",
]);

export function voiceConfigured() {
  try {
    const settings = voiceSettings();
    return Boolean(
      settings.accountId && /^[a-f0-9]{32}$/i.test(settings.accountId) && settings.apiToken,
    );
  } catch {
    return false;
  }
}
