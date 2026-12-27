import { randomUUID } from "node:crypto";
import { createOpenAI } from "@ai-sdk/openai";
import {
  APICallError,
  StreamProviderError,
  isStepCount,
  streamText,
  tool,
  type LanguageModel,
} from "ai";
import { z } from "zod";
import type { ChatEvent, ChatMessage, BusinessInput } from "@/contracts/chat";
import { businessInputSchema } from "@/contracts/chat";
import { chatSettings } from "./settings";
import {
  ChatError,
  proposeContext,
  reserveTurn,
  type GuestSession,
} from "./store";
import { discoveryPrompt } from "./prompt";
import { googleStatus } from "@/server/google/service";
import { analysisStatus } from "@/server/analysis/service";
function cloudflareConfigured(
  settings: ReturnType<typeof chatSettings>,
): settings is ReturnType<typeof chatSettings> & {
  cloudflareAccountId: string;
  cloudflareApiToken: string;
} {
  return Boolean(
    settings.cloudflareAccountId &&
      /^[a-f0-9]{32}$/i.test(settings.cloudflareAccountId) &&
      settings.cloudflareApiToken &&
      /^@cf\/[a-z0-9][a-z0-9./_-]{0,119}$/.test(settings.model),
  );
}
const patchSchema = z
  .object({
    businessName: z.string().max(160).nullable(),
    category: z.string().max(160).nullable(),
    offer: z.string().max(1000).nullable(),
    audience: z.string().max(1000).nullable(),
    goals: z.string().max(1000).nullable(),
  })
  .strict();
export function isChatAvailable() {
  try {
    const settings = chatSettings();
    return settings.provider === "cloudflare"
      ? cloudflareConfigured(settings)
      : Boolean(settings.apiKey);
  } catch {
    return false;
  }
}
function configuredModel(): LanguageModel {
  const settings = chatSettings();
  if (settings.provider === "cloudflare") {
    if (!cloudflareConfigured(settings))
      throw new ChatError(
        "CONFIGURATION",
        "The AI assistant is not configured yet. Please try again once it is connected.",
        503,
      );
    return createOpenAI({
      apiKey: settings.cloudflareApiToken,
      baseURL: `https://api.cloudflare.com/client/v4/accounts/${settings.cloudflareAccountId}/ai/v1`,
      ...(settings.model === "@cf/google/gemma-4-26b-a4b-it"
        ? {
            fetch: (url, init) => {
              const body = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
              return fetch(url, {
                ...init,
                ...(body ? { body: JSON.stringify({ ...body, chat_template_kwargs: { enable_thinking: false } }) } : {}),
              });
            },
          }
        : {}),
    }).chat(settings.model);
  }
  if (!settings.apiKey)
    throw new ChatError(
      "CONFIGURATION",
      "The AI assistant is not configured yet. Please try again once it is connected.",
      503,
    );
  return createOpenAI({ apiKey: settings.apiKey }).responses(settings.model);
}
export function startTurn({
  session,
  message,
  requestId,
  signal,
  model,
  channel = "text",
}: {
  session: GuestSession;
  message: string;
  requestId: string;
  signal: AbortSignal;
  model?: LanguageModel;
  channel?: "text" | "voice";
}) {
  const settings = chatSettings();
  const selectedModel = model ?? configuredModel();
  const release = reserveTurn(session, requestId, message);
  const timer = AbortSignal.timeout(settings.timeoutMs);
  const combinedSignal = AbortSignal.any([signal, timer]);
  async function* events(): AsyncGenerator<ChatEvent> {
    const pending: ChatEvent[] = [];
    const assistant: ChatMessage = {
      id: randomUUID(),
      role: "assistant",
      text: "",
    };
    let failed = false;
    try {
      const google = googleStatus(session);
      const analysis = analysisStatus(session);
      const result = streamText({
        model: selectedModel,
        system: discoveryPrompt(session.context, {
          configured: google.configured,
          connection: google.connection,
          profileSelected: Boolean(google.selectedProfile),
          profileSource: google.selectedProfile?.source ?? null,
        }, { status: analysis.status }, channel),
        messages: session.messages.map((item) => ({
          role: item.role,
          content: item.text,
        })),
        tools: {
          saveBusinessContext: tool({
            description:
              "Save only business facts explicitly supplied or corrected by this visitor. Null leaves a field unchanged. Empty string removes a field only when explicitly requested. Cannot confirm business details or connect Google.",
            inputSchema: patchSchema,
            strict: settings.provider === "openai",
            execute: async (input) => {
              if (combinedSignal.aborted) throw new Error("Aborted");
              const parsed = patchSchema.parse(input);
              const patch = Object.fromEntries(
                // Some compatible models serialize JSON null as the string "null".
                // Treat that sentinel as absent instead of storing an invented fact.
                Object.entries(parsed).filter(
                  ([, value]) => value !== null && value.trim().toLowerCase() !== "null",
                ),
              ) as Partial<BusinessInput>;
              // Validate both tool input and merged fields before committing a proposed context.
              businessInputSchema.partial().parse(patch);
              const context = proposeContext(session, patch);
              pending.push({ type: "context", context: { ...context } });
              return {
                saved: true,
                context,
                requiresCustomerConfirmation: !context.confirmed,
              };
            },
          }),
        },
        stopWhen: isStepCount(3),
        maxOutputTokens: settings.maxOutputTokens,
        maxRetries: 0,
        abortSignal: combinedSignal,
        ...(settings.provider === "openai"
          ? {
              providerOptions: {
                openai: {
                  store: false,
                  reasoningEffort: "none",
                  reasoningSummary: null,
                  textVerbosity: "low",
                },
              },
            }
          : {}),
        onError: () => {
          /* Provider payloads can contain user data: never log them. */
        },
      });
      for await (const part of result.stream) {
        while (pending.length) yield pending.shift()!;
        if (part.type === "text-delta") {
          if (!assistant.text) session.messages.push(assistant);
          assistant.text += part.text;
          yield { type: "text", text: part.text };
        } else if (part.type === "error") {
          throw part.error;
        } else if (part.type === "tool-error") {
          throw new Error("Provider generation failed");
        } else if (part.type === "abort") {
          throw new Error("Generation aborted");
        }
      }
      while (pending.length) yield pending.shift()!;
      if (combinedSignal.aborted) throw new Error("Generation aborted");
      if (!assistant.text.trim()) throw new Error("No answer generated");
      yield { type: "done" };
    } catch (error) {
      failed = true;
      const status =
        APICallError.isInstance(error) || StreamProviderError.isInstance(error)
          ? error.statusCode
          : undefined;
      const timedOut = timer.aborted || status === 408;
      if (assistant.text) assistant.interrupted = true;
      if (!signal.aborted)
        yield {
          type: "error",
          code: timedOut
            ? "TIMEOUT"
            : status === 429
              ? "RATE_LIMIT"
              : "PROVIDER_ERROR",
          message: timedOut
            ? "The reply took too long. Please try again."
            : status === 429
              ? "The AI service is busy. Please try again in a minute."
              : "The assistant could not finish this reply. Please try again.",
        };
    } finally {
      if (combinedSignal.aborted || failed)
        if (assistant.text) assistant.interrupted = true;
      if (combinedSignal.aborted || failed)
        session.failedRequests.add(requestId);
      release();
    }
  }
  return { events: events() };
}
