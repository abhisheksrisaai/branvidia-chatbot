import { chatRequestSchema, type ChatEvent } from "@/contracts/chat";
import { ChatError } from "@/server/chat/store";
import { requestSession } from "@/server/chat/request-session";
import { startTurn } from "@/server/chat/service";
import {
  assertSameOrigin,
  errorResponse,
  readJson,
} from "@/server/security/http";
export const runtime = "nodejs";
export const maxDuration = 60;
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const input = chatRequestSchema.safeParse(await readJson(request));
    if (!input.success)
      throw new ChatError(
        "INVALID_REQUEST",
        "Please send a message of up to 2,000 characters.",
        400,
      );
    const session = await requestSession();
    const abort = new AbortController();
    const { events } = startTurn({
      session,
      ...input.data,
      signal: AbortSignal.any([request.signal, abort.signal]),
    });
    const encoder = new TextEncoder();
    let cancelled = false;
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const send = (event: ChatEvent) => {
          if (!cancelled)
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify(event)}\n\n`),
            );
        };
        try {
          for await (const event of events) send(event);
        } catch {
          try {
            send({
              type: "error",
              code: "PROVIDER_ERROR",
              message:
                "The assistant could not finish this reply. Please try again.",
            });
          } catch {
            /* Closed client connection. */
          }
        } finally {
          if (!cancelled)
            try {
              controller.close();
            } catch {
              /* Client already closed. */
            }
        }
      },
      cancel() {
        cancelled = true;
        abort.abort();
      },
    });
    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-store, no-transform",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
