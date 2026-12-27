"use client";
import { interfaceLimits } from "@/config/features";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
  type ReactNode,
} from "react";
import type {
  BusinessContext,
  ChatMessage,
  SessionResponse,
} from "@/contracts/chat";
const emptyContext: BusinessContext = {
  businessName: "",
  category: "",
  offer: "",
  audience: "",
  goals: "",
  confirmed: false,
  version: 0,
};
type ChatState = {
  messages: ChatMessage[];
  context: BusinessContext;
  googleDeclined: boolean;
  declineGoogle: () => void;
  draft: string;
  setDraft: (value: string) => void;
  loading: boolean;
  busy: boolean;
  available: boolean;
  voiceAvailable: boolean;
  voiceMaxAudioSeconds: number;
  provider: SessionResponse["availability"]["provider"];
  error: string | null;
  send: (text?: string) => Promise<void>;
  stop: () => void;
  retry: () => void;
  saveContext: (fields: BusinessContext) => Promise<void>;
  reload: () => Promise<void>;
};
const Context = createContext<ChatState | null>(null);
function safeError(value: unknown, fallback: string) {
  if (value && typeof value === "object" && "error" in value) {
    const error = (value as { error?: { message?: unknown } }).error;
    if (typeof error?.message === "string") return error.message;
  }
  return fallback;
}
async function fetchSession(signal?: AbortSignal): Promise<SessionResponse> {
  const response = await fetch("/api/session", {
    cache: "no-store",
    signal: signal
      ? AbortSignal.any([
          signal,
          AbortSignal.timeout(interfaceLimits.sessionTimeoutMs),
        ])
      : AbortSignal.timeout(interfaceLimits.sessionTimeoutMs),
  });
  if (!response.ok) throw new Error("Session unavailable");
  return response.json();
}
export function ChatProvider({ children }: { children: ReactNode }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [context, setContext] = useState<BusinessContext>(emptyContext);
  const [googleDeclined, setGoogleDeclined] = useState(false);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [available, setAvailable] = useState(false);
  const [voiceAvailable, setVoiceAvailable] = useState(false);
  const [voiceMaxAudioSeconds, setVoiceMaxAudioSeconds] = useState(30);
  const [provider, setProvider] = useState<
    SessionResponse["availability"]["provider"]
  >();
  const [error, setError] = useState<string | null>(null);
  const active = useRef<AbortController | null>(null);
  const last = useRef<{ message: string; requestId: string } | null>(null);
  const applySession = useCallback((data: SessionResponse) => {
    setMessages(data.messages);
    setContext(data.context);
    setAvailable(data.availability.chat);
    setVoiceAvailable(data.availability.voice ?? false);
    setVoiceMaxAudioSeconds(data.availability.voiceMaxAudioSeconds ?? 30);
    setProvider(data.availability.provider);
    setError(null);
  }, []);
  const reload = useCallback(async () => {
    try {
      applySession(await fetchSession());
    } catch {
      setError("Your conversation could not be loaded. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [applySession]);
  useEffect(() => {
    let mounted = true;
    const controller = new AbortController();
    fetchSession(controller.signal)
      .then((data) => {
        if (mounted) applySession(data);
      })
      .catch(() => {
        if (mounted)
          setError("Your conversation could not be loaded. Please try again.");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
      controller.abort();
      active.current?.abort();
    };
  }, [applySession]);
  async function submit(
    submission: { message: string; requestId: string },
    retry = false,
  ) {
    if (active.current || loading || !available) return;
    const controller = new AbortController();
    active.current = controller;
    last.current = submission;
    setBusy(true);
    setError(null);
    setDraft("");
    const assistantId = crypto.randomUUID();
    if (!retry)
      setMessages((previous) => [
        ...previous,
        { id: submission.requestId, role: "user", text: submission.message },
      ]);
    setMessages((previous) => {
      const userIndex = previous.findIndex(
        (item) => item.id === submission.requestId,
      );
      const history =
        retry && userIndex >= 0 ? previous.slice(0, userIndex + 1) : previous;
      return [...history, { id: assistantId, role: "assistant", text: "" }];
    });
    let finished = false;
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(submission),
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(interfaceLimits.chatTimeoutMs),
        ]),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(
          safeError(body, "The assistant could not respond. Please try again."),
        );
      }
      if (!response.body)
        throw new Error("The response was interrupted. Please try again.");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const result = await reader.read();
        buffer += decoder.decode(result.value, { stream: !result.done });
        const frames = buffer.split(/\r?\n\r?\n/);
        buffer = frames.pop() ?? "";
        for (const frame of frames) {
          const payload = frame
            .split(/\r?\n/)
            .filter((line) => line.startsWith("data:"))
            .map((line) => line.slice(5).trimStart())
            .join("\n");
          if (!payload) continue;
          const event = JSON.parse(payload);
          if (event.type === "text" && typeof event.text === "string")
            setMessages((previous) =>
              previous.map((message) =>
                message.id === assistantId
                  ? { ...message, text: message.text + event.text }
                  : message,
              ),
            );
          else if (event.type === "context") setContext(event.context);
          else if (event.type === "error") throw new Error(event.message);
          else if (event.type === "done") finished = true;
        }
        if (result.done) break;
      }
      if (!finished)
        throw new Error("The response was interrupted. You can retry.");
      last.current = null;
    } catch (cause) {
      if (controller.signal.aborted)
        setError("Response stopped. You can continue or retry.");
      else
        setError(
          cause instanceof Error
            ? cause.message
            : "The assistant could not respond. Please try again.",
        );
      setMessages((previous) =>
        previous
          .filter(
            (message) => message.id !== assistantId || message.text.length > 0,
          )
          .map((message) =>
            message.id === assistantId
              ? { ...message, interrupted: true }
              : message,
          ),
      );
      // Reconcile partial tool updates/history after a disconnected stream. Keep the error visible.
      void fetchSession()
        .then((data) => {
          if (
            !active.current &&
            last.current === submission &&
            data.messages.some((message) => message.id === submission.requestId)
          ) {
            setMessages(data.messages);
            setContext((previous) =>
              data.context.version >= previous.version
                ? data.context
                : previous,
            );
          }
        })
        .catch(() => {
          /* The original recoverable error remains visible. */
        });
    } finally {
      if (active.current === controller) active.current = null;
      setBusy(false);
    }
  }
  async function send(text?: string) {
    const message = (text ?? draft).trim();
    if (!message) return;
    await submit({ message, requestId: crypto.randomUUID() });
  }
  async function saveContext(fields: BusinessContext) {
    const response = await fetch("/api/business-context", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(interfaceLimits.sessionTimeoutMs),
      body: JSON.stringify({
        context: {
          businessName: fields.businessName,
          category: fields.category,
          offer: fields.offer,
          audience: fields.audience,
          goals: fields.goals,
        },
        version: fields.version,
        confirmed: true,
      }),
    });
    const body = await response.json();
    if (!response.ok) {
      if (response.status === 409) {
        try {
          const latest = await fetchSession();
          setContext((previous) =>
            latest.context.version >= previous.version
              ? latest.context
              : previous,
          );
        } catch {
          /* Preserve edits and the original conflict when refresh is unavailable. */
        }
        throw new Error(
          "Your business details changed. Close this form and reopen it to review the latest version.",
        );
      }
      throw new Error(
        safeError(body, "Your details could not be saved. Please try again."),
      );
    }
    setContext(body.context ?? body);
  }
  return (
    <Context.Provider
      value={{
        messages,
        context,
        googleDeclined,
        declineGoogle: () => setGoogleDeclined(true),
        draft,
        setDraft,
        loading,
        busy,
        available,
        voiceAvailable,
        voiceMaxAudioSeconds,
        provider,
        error,
        send,
        stop: () => active.current?.abort(),
        retry: () => {
          if (last.current) void submit(last.current, true);
          else void reload();
        },
        saveContext,
        reload,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useConversation() {
  const state = useContext(Context);
  if (!state) throw new Error("Conversation provider is missing.");
  return state;
}
