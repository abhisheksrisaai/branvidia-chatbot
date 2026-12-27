import { ChatError } from "@/server/chat/store";
export function assertSameOrigin(request: Request) {
  // Next may construct request.url with its bind hostname (e.g. 127.0.0.1).
  // Browser Host is the requested public authority; compare against it, not the bind address.
  const origin = request.headers.get("origin");
  const url = new URL(request.url);
  const authority = request.headers.get("host") ?? url.host;
  const expected = `${url.protocol}//${authority.toLowerCase()}`;
  if (!origin || origin !== expected)
    throw new ChatError(
      "INVALID_ORIGIN",
      "This request could not be verified. Please refresh the page and try again.",
      403,
    );
}
export async function readJson(
  request: Request,
  maxBytes = 12000,
): Promise<unknown> {
  if (
    !request.headers
      .get("content-type")
      ?.toLowerCase()
      .startsWith("application/json")
  )
    throw new ChatError(
      "INVALID_REQUEST",
      "Please send a valid JSON request.",
      415,
    );
  const reader = request.body?.getReader();
  if (!reader)
    throw new ChatError("INVALID_REQUEST", "The request is empty.", 400);
  const chunks: Uint8Array[] = [];
  let length = 0;
  while (true) {
    const item = await reader.read();
    if (item.done) break;
    length += item.value.length;
    if (length > maxBytes) {
      await reader.cancel();
      throw new ChatError(
        "REQUEST_TOO_LARGE",
        "That message is too large. Please shorten it and try again.",
        413,
      );
    }
    chunks.push(item.value);
  }
  try {
    const text = new TextDecoder().decode(Buffer.concat(chunks));
    return JSON.parse(text);
  } catch {
    throw new ChatError(
      "INVALID_REQUEST",
      "Please send a valid JSON request.",
      400,
    );
  }
}
export function errorResponse(error: unknown) {
  const safe =
    error instanceof ChatError
      ? error
      : new ChatError(
          "INTERNAL_ERROR",
          "Something interrupted the assistant. Please try again.",
          500,
        );
  return Response.json(
    { error: { code: safe.code, message: safe.message } },
    {
      status: safe.status,
      headers: {
        "Cache-Control": "no-store",
        ...(safe.status === 429 ? { "Retry-After": "60" } : {}),
      },
    },
  );
}
