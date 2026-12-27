import { z } from "zod";
import { requestSession } from "@/server/chat/request-session";
import { selectGoogleProfile } from "@/server/google/service";
import { googleInput, googleJson } from "@/server/google/http";
import {
  accountNameSchema,
  locationNameSchema,
} from "@/server/google/normalize";
import { errorResponse } from "@/server/security/http";
export const runtime = "nodejs";
const schema = z
  .object({ accountName: accountNameSchema, locationName: locationNameSchema })
  .strict();
export async function POST(request: Request) {
  try {
    const input = await googleInput(request, schema);
    return googleJson(
      await selectGoogleProfile(
        await requestSession(),
        input.accountName,
        input.locationName,
      ),
    );
  } catch (error) {
    return errorResponse(error);
  }
}
