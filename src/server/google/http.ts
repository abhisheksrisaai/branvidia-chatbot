import { ChatError } from "@/server/chat/store";
import { assertSameOrigin, readJson } from "@/server/security/http";
import { requireGoogleSettings } from "./settings";
import type { z } from "zod";

export async function googleInput<T>(request: Request, schema: z.ZodType<T>) {
  assertSameOrigin(request);
  const parsed = schema.safeParse(await readJson(request, 4000));
  if (!parsed.success)
    throw new ChatError(
      "INVALID_REQUEST",
      "Please check your Google connection request and try again.",
      400,
    );
  return parsed.data;
}

export function assertGoogleOrigin(request: Request) {
  // Authorization must return to the same origin that owns this conversation cookie.
  const settings = requireGoogleSettings();
  if (request.headers.get("origin") !== settings.origin)
    throw new ChatError(
      "GOOGLE_ORIGIN_MISMATCH",
      "Open the app at its configured address before connecting Google.",
      400,
    );
}

export function googleJson(value: unknown) {
  return Response.json(value, {
    headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
}
