import { requestSession } from "@/server/chat/request-session";
import { listSavedAnalyses } from "@/server/analysis/history";
import { errorResponse } from "@/server/security/http";
import { ChatError } from "@/server/chat/store";
export const runtime = "nodejs";
export async function GET(request: Request) {
  try {
    const query = new URL(request.url).searchParams;
    if ([...query.keys()].some((key) => !["offset", "limit"].includes(key)))
      throw new ChatError(
        "INVALID_REQUEST",
        "Choose a valid report page.",
        400,
      );
    const number = (key: string, fallback: number) => {
      const value = query.get(key);
      if (value === null) return fallback;
      if (!/^\d{1,3}$/.test(value))
        throw new ChatError(
          "INVALID_REQUEST",
          "Choose a valid report page.",
          400,
        );
      return Number(value);
    };
    return Response.json(
      listSavedAnalyses(
        await requestSession(),
        number("offset", 0),
        number("limit", 20),
      ),
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
