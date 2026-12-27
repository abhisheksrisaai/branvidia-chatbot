import { contextRequestSchema } from "@/contracts/chat";
import { ChatError, saveContext } from "@/server/chat/store";
import { requestSession } from "@/server/chat/request-session";
import {
  assertSameOrigin,
  errorResponse,
  readJson,
} from "@/server/security/http";
export const runtime = "nodejs";
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const input = contextRequestSchema.safeParse(await readJson(request));
    if (!input.success)
      throw new ChatError(
        "INVALID_REQUEST",
        "Please check the business details and try again.",
        400,
      );
    const session = await requestSession();
    const context = saveContext(
      session,
      input.data.context,
      input.data.version,
      input.data.confirmed,
    );
    return Response.json(
      { context },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
