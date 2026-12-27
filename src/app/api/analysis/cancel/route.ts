import { requestSession } from "@/server/chat/request-session";
import { cancelAnalysis } from "@/server/analysis/service";
import { assertSameOrigin, errorResponse, readJson } from "@/server/security/http";
import { z } from "zod";
import { ChatError } from "@/server/chat/store";
export const runtime = "nodejs";
export async function POST(request: Request) {
  try { assertSameOrigin(request); if (!z.object({}).strict().safeParse(await readJson(request, 1024)).success) throw new ChatError("INVALID_REQUEST", "Please check your analysis request.", 400); return Response.json(cancelAnalysis(await requestSession()), { headers: { "Cache-Control": "no-store" } }); }
  catch (error) { return errorResponse(error); }
}
