import { requestSession } from "@/server/chat/request-session";
import { ChatError } from "@/server/chat/store";
import { assertSameOrigin, errorResponse } from "@/server/security/http";
import { readVoiceAudio } from "@/server/voice/request";
import { transcribeVoiceTurn } from "@/server/voice/service";
import { supportedAudioTypes, voiceSettings } from "@/server/voice/settings";

export const runtime = "nodejs";
export const maxDuration = 45;

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const settings = voiceSettings();
    const session = await requestSession();
    const mediaType = (request.headers.get("content-type") || "").split(";", 1)[0].trim().toLowerCase();
    if (!supportedAudioTypes.has(mediaType))
      throw new ChatError("UNSUPPORTED_AUDIO", "This browser audio format is not supported. You can continue by text.", 415);
    const length = Number(request.headers.get("content-length") || 0);
    if (length > settings.maxAudioBytes)
      throw new ChatError("AUDIO_TOO_LARGE", "That recording is too large. Try a shorter voice message.", 413);
    const audio = await readVoiceAudio(request, settings.maxAudioBytes);
    const result = await transcribeVoiceTurn({ session, audio, mediaType, signal: request.signal });
    return Response.json(result, { headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
  } catch (error) {
    return errorResponse(error);
  }
}
