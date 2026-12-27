import { z } from "zod";
import { requestSession } from "@/server/chat/request-session";
import { startGoogleDemo } from "@/server/google/service";
import { googleInput, googleJson } from "@/server/google/http";
import { errorResponse } from "@/server/security/http";
export const runtime = "nodejs";
const schema = z
  .object({ contextVersion: z.number().int().nonnegative() })
  .strict();
export async function POST(request: Request) {
  try {
    const input = await googleInput(request, schema);
    return googleJson(
      startGoogleDemo(await requestSession(), input.contextVersion),
    );
  } catch (error) {
    return errorResponse(error);
  }
}
