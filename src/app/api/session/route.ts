import { NextResponse } from "next/server";
import { SESSION_COOKIE, signSessionId } from "@/server/chat/store";
import { requestSession } from "@/server/chat/request-session";
import { isChatAvailable } from "@/server/chat/service";
import { chatSettings } from "@/server/chat/settings";
import { voiceConfigured, voiceSettings } from "@/server/voice/settings";
import { errorResponse } from "@/server/security/http";
export const runtime = "nodejs";
export async function GET(request: Request) {
  try {
    const session = await requestSession(true);
    const voice = voiceConfigured() && isChatAvailable();
    const response = NextResponse.json(
      {
        messages: session.messages,
        context: session.context,
        availability: {
          chat: isChatAvailable(),
          voice,
          voiceMaxAudioSeconds: voice ? voiceSettings().maxAudioSeconds : null,
          provider:
            chatSettings().provider === "cloudflare"
              ? "Cloudflare Workers AI"
              : "OpenAI",
        },
      },
      { headers: { "Cache-Control": "no-store" } },
    );
    response.cookies.set(SESSION_COOKIE, signSessionId(session.id), {
      httpOnly: true,
      sameSite: "lax",
      secure: new URL(request.url).protocol === "https:",
      path: "/",
      maxAge: Math.floor(chatSettings().sessionTtlMs / 1000),
    });
    return response;
  } catch (error) {
    return errorResponse(error);
  }
}
