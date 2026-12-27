import { requestSession } from "@/server/chat/request-session";
import { ChatError } from "@/server/chat/store";
import { assertSameOrigin, errorResponse, readJson } from "@/server/security/http";
import { respondToVoiceTranscript } from "@/server/voice/service";
import { z } from "zod";

export const runtime = "nodejs";
export const maxDuration = 90;

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const input = z.object({ transcript: z.string().trim().min(1).max(2000) }).strict().safeParse(await readJson(request, 4000));
    if (!input.success) throw new ChatError("INVALID_TRANSCRIPT", "Please check the transcript and keep it under 2,000 characters.", 400);
    const session = await requestSession();
    const result = await respondToVoiceTranscript({ session, transcript: input.data.transcript, signal: request.signal });
    return Response.json(result, { headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
  } catch (error) {
    return errorResponse(error);
  }
}
