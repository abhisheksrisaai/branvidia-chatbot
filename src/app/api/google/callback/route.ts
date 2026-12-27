import { requestSession } from "@/server/chat/request-session";
import { finishGoogleConnection } from "@/server/google/service";
export const runtime = "nodejs";
export async function GET(request: Request) {
  let outcome = "error";
  try {
    outcome = await finishGoogleConnection(
      await requestSession(),
      new URL(request.url).searchParams,
    );
  } catch {
    /* Expired guests return to the conversation with a generic outcome. */
  }
  return new Response(null, {
    status: 303,
    headers: {
      Location: `/workspace?google=${outcome}`,
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}
