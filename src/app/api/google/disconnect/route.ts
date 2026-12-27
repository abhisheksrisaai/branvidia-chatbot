import { z } from "zod";
import { requestSession } from "@/server/chat/request-session";
import { disconnectGoogle } from "@/server/google/service";
import { googleInput, googleJson } from "@/server/google/http";
import { errorResponse } from "@/server/security/http";
export const runtime = "nodejs";
export async function POST(request: Request) {
  try {
    await googleInput(request, z.object({}).strict());
    return googleJson(await disconnectGoogle(await requestSession()));
  } catch (error) {
    return errorResponse(error);
  }
}
