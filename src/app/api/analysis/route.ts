import { requestSession } from "@/server/chat/request-session";
import { analysisStatus } from "@/server/analysis/service";
import { errorResponse } from "@/server/security/http";
export const runtime = "nodejs";
export async function GET() {
  try { return Response.json(analysisStatus(await requestSession()), { headers: { "Cache-Control": "no-store" } }); }
  catch (error) { return errorResponse(error); }
}
