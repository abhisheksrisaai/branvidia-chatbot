import { ChatError } from "@/server/chat/store";

export async function readVoiceAudio(request: Request, limit: number) {
  if (!request.body) throw new ChatError("INVALID_AUDIO", "No voice recording was received.", 400);
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const item = await reader.read();
      if (item.done) break;
      size += item.value.byteLength;
      if (size > limit) {
        await reader.cancel();
        throw new ChatError("AUDIO_TOO_LARGE", "That recording is too large. Try a shorter voice message.", 413);
      }
      chunks.push(item.value);
    }
  } finally {
    reader.releaseLock();
  }
  if (size < 256) throw new ChatError("AUDIO_TOO_SHORT", "The recording was too short. Please try again.", 422);
  const joined = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { joined.set(chunk, offset); offset += chunk.byteLength; }
  return joined;
}
