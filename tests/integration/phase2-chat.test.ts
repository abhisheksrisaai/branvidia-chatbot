import { randomUUID } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MockLanguageModelV4 } from "ai/test";
import { APICallError } from "ai";
import { isChatAvailable, startTurn } from "../../src/server/chat/service";
import { chatSettings } from "../../src/server/chat/settings";
import { resolveSession } from "../../src/server/chat/store";
import type { ChatEvent } from "../../src/contracts/chat";
const usage = {
  inputTokens: {
    total: 10,
    noCache: 10,
    cacheRead: undefined,
    cacheWrite: undefined,
  },
  outputTokens: { total: 10, text: 10, reasoning: undefined },
};
function textModel(text: string) {
  return new MockLanguageModelV4({
    doStream: async () => ({
      stream: new ReadableStream({
        start(controller) {
          controller.enqueue({ type: "text-start", id: "text" });
          controller.enqueue({ type: "text-delta", id: "text", delta: text });
          controller.enqueue({ type: "text-end", id: "text" });
          controller.enqueue({
            type: "finish",
            finishReason: { unified: "stop", raw: undefined },
            usage,
          });
          controller.close();
        },
      }),
    }),
  });
}
async function collect(events: AsyncIterable<ChatEvent>) {
  const result: ChatEvent[] = [];
  for await (const event of events) result.push(event);
  return result;
}
afterEach(() => vi.unstubAllEnvs());
describe("actual SDK with synthetic provider boundary", () => {
  it("streams text, retains server history and excludes provider reasoning", async () => {
    const session = resolveSession(undefined, true);
    const model = new MockLanguageModelV4({
      doStream: async () => ({
        stream: new ReadableStream({
          start(c) {
            c.enqueue({ type: "reasoning-start", id: "private" });
            c.enqueue({
              type: "reasoning-delta",
              id: "private",
              delta: "PRIVATE TEST SENTINEL",
            });
            c.enqueue({ type: "reasoning-end", id: "private" });
            c.enqueue({ type: "text-start", id: "t" });
            c.enqueue({
              type: "text-delta",
              id: "t",
              delta: "What does your business offer?",
            });
            c.enqueue({ type: "text-end", id: "t" });
            c.enqueue({
              type: "finish",
              finishReason: { unified: "stop", raw: undefined },
              usage,
            });
            c.close();
          },
        }),
      }),
    });
    const result = await collect(
      startTurn({
        session,
        message: "Hello",
        requestId: randomUUID(),
        signal: new AbortController().signal,
        model,
      }).events,
    );
    expect(result).toEqual([
      { type: "text", text: "What does your business offer?" },
      { type: "done" },
    ]);
    expect(JSON.stringify(result)).not.toContain("SENTINEL");
    expect(session.messages.map((m) => m.role)).toEqual(["user", "assistant"]);
    expect(session.busy).toBe(false);
    expect(model.doStreamCalls[0].prompt[0].content).toContain(
      "AI-generated reports from an authorized Google profile or an explicitly labelled fictional demo profile",
    );
  });
  it.each([false, true])("validates tool fields and treats string null as absent (sparse=%s)", async (sparse) => {
    const session = resolveSession(undefined, true);
    let step = 0;
    const model = new MockLanguageModelV4({
      doStream: async () => {
        step++;
        return {
          stream: new ReadableStream({
            start(c) {
              if (step === 1) {
                c.enqueue({
                  type: "tool-call",
                  toolCallId: "context-1",
                  toolName: "saveBusinessContext",
                  input: JSON.stringify({
                    businessName: "Synthetic Studio",
                    category: sparse ? "null" : "Design",
                    offer: sparse ? null : "Brand kits",
                    audience: sparse ? "null" : "Local shops",
                    goals: sparse ? null : "More enquiries",
                  }),
                });
                c.enqueue({
                  type: "finish",
                  finishReason: { unified: "tool-calls", raw: undefined },
                  usage,
                });
              } else {
                c.enqueue({ type: "text-start", id: "t" });
                c.enqueue({
                  type: "text-delta",
                  id: "t",
                  delta: "Please review your business summary.",
                });
                c.enqueue({ type: "text-end", id: "t" });
                c.enqueue({
                  type: "finish",
                  finishReason: { unified: "stop", raw: undefined },
                  usage,
                });
              }
              c.close();
            },
          }),
        };
      },
    });
    const result = await collect(
      startTurn({
        session,
        message:
          "I run Synthetic Studio, a design studio offering brand kits for local shops. I want more enquiries.",
        requestId: randomUUID(),
        signal: new AbortController().signal,
        model,
      }).events,
    );
    expect(session.context).toMatchObject({
      businessName: "Synthetic Studio",
      confirmed: false,
      version: 1,
    });
    if (sparse)
      for (const field of ["category", "offer", "audience", "goals"] as const)
        expect(session.context[field]).toBe("");
    expect(result.some((e) => e.type === "context")).toBe(true);
    expect(result.at(-1)).toEqual({ type: "done" });
    expect(step).toBe(2);
  });
  it("rejects malformed tool output and does not fabricate context or answer", async () => {
    const session = resolveSession(undefined, true);
    const model = new MockLanguageModelV4({
      doStream: async () => ({
        stream: new ReadableStream({
          start(c) {
            c.enqueue({
              type: "tool-call",
              toolCallId: "bad",
              toolName: "saveBusinessContext",
              input: '{"businessName":42}',
            });
            c.enqueue({
              type: "finish",
              finishReason: { unified: "tool-calls", raw: undefined },
              usage,
            });
            c.close();
          },
        }),
      }),
    });
    const result = await collect(
      startTurn({
        session,
        message: "Hello",
        requestId: randomUUID(),
        signal: new AbortController().signal,
        model,
      }).events,
    );
    expect(result.at(-1)).toMatchObject({
      type: "error",
      code: "PROVIDER_ERROR",
    });
    expect(session.context.businessName).toBe("");
    expect(session.busy).toBe(false);
  });
  it("sanitizes provider failures and unlocks the conversation", async () => {
    const session = resolveSession(undefined, true);
    const model = new MockLanguageModelV4({
      doStream: async () => {
        throw new Error("sensitive-provider-payload");
      },
    });
    const result = await collect(
      startTurn({
        session,
        message: "Hello",
        requestId: randomUUID(),
        signal: new AbortController().signal,
        model,
      }).events,
    );
    expect(JSON.stringify(result)).not.toContain("sensitive-provider-payload");
    expect(result.at(-1)).toMatchObject({
      type: "error",
      code: "PROVIDER_ERROR",
    });
    expect(session.busy).toBe(false);
  });
  it("missing real credential returns a configuration error before accepting a message", () => {
    vi.stubEnv("AI_CHAT_PROVIDER", "cloudflare");
    vi.stubEnv("CLOUDFLARE_ACCOUNT_ID", "");
    vi.stubEnv("CLOUDFLARE_API_TOKEN", "");
    const session = resolveSession(undefined, true);
    expect(() =>
      startTurn({
        session,
        message: "Hello",
        requestId: randomUUID(),
        signal: new AbortController().signal,
      }),
    ).toThrow("not configured");
    expect(session.messages).toHaveLength(0);
  });
  it("invalid Cloudflare model disables chat without breaking unrelated settings", () => {
    vi.stubEnv("AI_CHAT_PROVIDER", "cloudflare");
    vi.stubEnv("AI_CHAT_MODEL", "gpt-6-luna");
    vi.stubEnv("CLOUDFLARE_ACCOUNT_ID", "0123456789abcdef0123456789abcdef");
    vi.stubEnv("CLOUDFLARE_API_TOKEN", "synthetic-token");
    expect(chatSettings().maxMessages).toBeGreaterThan(0);
    expect(isChatAvailable()).toBe(false);
    const session = resolveSession(undefined, true);
    expect(() =>
      startTurn({
        session,
        message: "Hello",
        requestId: randomUUID(),
        signal: new AbortController().signal,
      }),
    ).toThrow("not configured");
  });
  it("preserves an interrupted partial reply and releases the turn on cancellation", async () => {
    const session = resolveSession(undefined, true);
    const abort = new AbortController();
    const turn = startTurn({
      session,
      message: "Hello",
      requestId: randomUUID(),
      signal: abort.signal,
      model: textModel("A partial reply"),
    });
    const events: ChatEvent[] = [];
    for await (const event of turn.events) {
      events.push(event);
      if (event.type === "text") abort.abort();
    }
    expect(session.busy).toBe(false);
    expect(session.messages.at(-1)?.interrupted).toBe(true);
    expect(events.some((e) => e.type === "done")).toBe(false);
  });
  it("retries the latest failed request without duplicating its user message", async () => {
    const session = resolveSession(undefined, true);
    const requestId = randomUUID();
    const failed = new MockLanguageModelV4({
      doStream: async () => {
        throw new Error("Synthetic failure");
      },
    });
    await collect(
      startTurn({
        session,
        message: "Retry my question",
        requestId,
        signal: new AbortController().signal,
        model: failed,
      }).events,
    );
    expect(session.failedRequests.has(requestId)).toBe(true);
    await collect(
      startTurn({
        session,
        message: "Retry my question",
        requestId,
        signal: new AbortController().signal,
        model: textModel("A completed answer"),
      }).events,
    );
    expect(
      session.messages.filter((item) => item.role === "user"),
    ).toHaveLength(1);
    expect(session.messages.at(-1)?.text).toBe("A completed answer");
    expect(() =>
      startTurn({
        session,
        message: "Retry my question",
        requestId,
        signal: new AbortController().signal,
        model: textModel("Must not run"),
      }),
    ).toThrow("already been submitted");
  });
  it("bounds provider latency and reports a safe timeout", async () => {
    vi.stubEnv("CHAT_TIMEOUT_MS", "1000");
    const session = resolveSession(undefined, true);
    const model = new MockLanguageModelV4({
      doStream: async ({ abortSignal }) => {
        await new Promise<void>((resolve) => {
          if (abortSignal?.aborted) resolve();
          else
            abortSignal?.addEventListener("abort", () => resolve(), {
              once: true,
            });
        });
        throw new Error("Synthetic provider aborted");
      },
    });
    const result = await collect(
      startTurn({
        session,
        message: "Hello",
        requestId: randomUUID(),
        signal: new AbortController().signal,
        model,
      }).events,
    );
    expect(result.at(-1)).toMatchObject({ type: "error", code: "TIMEOUT" });
    expect(session.busy).toBe(false);
  });
  it("recognizes upstream rate limits without leaking provider data", async () => {
    const session = resolveSession(undefined, true);
    const model = new MockLanguageModelV4({
      doStream: async () => {
        throw new APICallError({
          message: "private raw failure",
          url: "https://api.openai.com/v1/responses",
          statusCode: 429,
          requestBodyValues: { secret: "not public" },
          responseBody: "private-response",
        });
      },
    });
    const result = await collect(
      startTurn({
        session,
        message: "Hello",
        requestId: randomUUID(),
        signal: new AbortController().signal,
        model,
      }).events,
    );
    expect(result.at(-1)).toMatchObject({ type: "error", code: "RATE_LIMIT" });
    expect(JSON.stringify(result)).not.toContain("private");
    expect(session.busy).toBe(false);
  });
});
