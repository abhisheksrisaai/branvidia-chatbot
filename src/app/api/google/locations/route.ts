import { requestSession } from "@/server/chat/request-session";
import { listGoogleLocations } from "@/server/google/service";
import { googleJson } from "@/server/google/http";
import { errorResponse } from "@/server/security/http";
export const runtime = "nodejs";
export async function GET(request: Request) {
  try {
    return googleJson(
      await listGoogleLocations(
        await requestSession(),
        new URL(request.url).searchParams.get("accountName") || "",
      ),
    );
  } catch (error) {
    return errorResponse(error);
  }
}
