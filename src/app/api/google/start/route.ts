import { z } from "zod";
import { requestSession } from "@/server/chat/request-session";
import { startGoogleConnection } from "@/server/google/service";
import {
  assertGoogleOrigin,
  googleInput,
  googleJson,
} from "@/server/google/http";
import { errorResponse } from "@/server/security/http";
export const runtime = "nodejs";
const schema = z
  .object({
    consent: z.literal(true),
    contextVersion: z.number().int().nonnegative(),
  })
  .strict();
export async function POST(request: Request) {
  try {
    const input = await googleInput(request, schema);
    const session = await requestSession();
    assertGoogleOrigin(request);
    return googleJson(
      await startGoogleConnection(session, input.contextVersion),
    );
  } catch (error) {
    return errorResponse(error);
  }
}
