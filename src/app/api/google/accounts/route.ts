import { requestSession } from "@/server/chat/request-session";
import { listGoogleAccounts } from "@/server/google/service";
import { googleJson } from "@/server/google/http";
import { errorResponse } from "@/server/security/http";
export const runtime = "nodejs";
export async function GET() {
  try {
    return googleJson(await listGoogleAccounts(await requestSession()));
  } catch (error) {
    return errorResponse(error);
  }
}
