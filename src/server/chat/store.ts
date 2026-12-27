import { randomUUID, createHmac, timingSafeEqual } from "node:crypto";
import {
  emptyBusinessContext,
  businessInputSchema,
  type BusinessContext,
  type BusinessInput,
  type ChatMessage,
} from "@/contracts/chat";
import { chatSettings } from "./settings";
import {
  durableGet,
  durablePut,
  durableDelete,
  durableSecret,
  durableTouchGuest,
} from "@/server/storage/durable";
export class ChatError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export type GuestSession = {
  id: string;
  messages: ChatMessage[];
  context: BusinessContext;
  expiresAt: number;
  requests: Map<string, number>;
  failedRequests: Set<string>;
  recentRequests: number[];
  busy: boolean;
};
type State = {
  sessions: Map<string, GuestSession>;
  secret?: Buffer;
  globalRequests: number[];
  active: number;
};
const globalStore = globalThis as typeof globalThis & {
  __branvidiaChat?: State;
};
const state = (globalStore.__branvidiaChat ??= {
  sessions: new Map(),
  secret: undefined,
  globalRequests: [],
  active: 0,
});
type SavedSession = Omit<GuestSession, "requests" | "failedRequests"> & {
  requests: [string, number][];
  failedRequests: string[];
};
export function persistSession(session: GuestSession) {
  durablePut(
    "sessions",
    session.id,
    {
      ...session,
      requests: [...session.requests],
      failedRequests: [...session.failedRequests],
    },
    session.expiresAt,
  );
  durableTouchGuest(session.id, session.expiresAt);
}
function restoredSession(id: string): GuestSession | undefined {
  const saved = durableGet<SavedSession>("sessions", id);
  if (!saved) return undefined;
  const session: GuestSession = {
    ...saved,
    requests: new Map(saved.requests),
    failedRequests: new Set(saved.failedRequests),
    busy: false,
  };
  if (saved.busy) {
    const lastUser = session.messages.findLast((item) => item.role === "user");
    if (lastUser) session.failedRequests.add(lastUser.id);
    const lastAssistant = session.messages.at(-1);
    if (lastAssistant?.role === "assistant") lastAssistant.interrupted = true;
  }
  state.sessions.set(id, session);
  persistSession(session);
  return session;
}
export const SESSION_COOKIE = "branvidia_guest";
export function signSessionId(id: string): string {
  return `${id}.${createHmac("sha256", (state.secret ??= durableSecret()))
    .update(id)
    .digest("base64url")}`;
}
export function verifySessionToken(
  token: string | undefined,
): string | undefined {
  if (!token || token.length > 200) return;
  const [id, signature, ...extra] = token.split(".");
  if (!id || !signature || extra.length) return;
  const expected = signSessionId(id).split(".")[1];
  const left = Buffer.from(signature),
    right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right)
    ? id
    : undefined;
}
export function resolveSession(
  token: string | undefined,
  create = false,
  now = Date.now(),
): GuestSession {
  const settings = chatSettings();
  for (const [id, session] of state.sessions)
    if (session.expiresAt <= now && !session.busy) {
      state.sessions.delete(id);
      durableDelete("sessions", id);
    }
  const id = verifySessionToken(token);
  const existing = id
    ? (state.sessions.get(id) ?? restoredSession(id))
    : undefined;
  if (existing && existing.expiresAt > now) {
    existing.expiresAt = now + settings.sessionTtlMs;
    persistSession(existing);
    return existing;
  }
  if (!create)
    throw new ChatError(
      "SESSION_EXPIRED",
      "This conversation has expired. Refresh the page to start again.",
      401,
    );
  if (state.sessions.size >= settings.maxSessions)
    throw new ChatError(
      "RATE_LIMIT",
      "The assistant is busy. Please try again shortly.",
      429,
    );
  const session: GuestSession = {
    id: randomUUID(),
    messages: [],
    context: emptyBusinessContext(),
    expiresAt: now + settings.sessionTtlMs,
    requests: new Map(),
    failedRequests: new Set(),
    recentRequests: [],
    busy: false,
  };
  state.sessions.set(session.id, session);
  persistSession(session);
  return session;
}
export function reserveTurn(
  session: GuestSession,
  requestId: string,
  message: string,
  now = Date.now(),
): () => void {
  const settings = chatSettings();
  const existingUserIndex = session.messages.findIndex(
    (item) => item.id === requestId && item.role === "user",
  );
  const latestUserIndex = session.messages.findLastIndex(
    (item) => item.role === "user",
  );
  const retry =
    session.failedRequests.has(requestId) &&
    existingUserIndex === latestUserIndex &&
    existingUserIndex >= 0 &&
    session.messages[existingUserIndex].text === message;
  if (session.requests.has(requestId) && !retry)
    throw new ChatError(
      "CONFLICT",
      "That message has already been submitted. Your conversation has been preserved.",
      409,
    );
  if (session.busy)
    throw new ChatError(
      "CONFLICT",
      "Please wait for the current reply or stop it before sending another message.",
      409,
    );
  if (!retry && session.messages.length >= settings.maxMessages)
    throw new ChatError(
      "CONVERSATION_LIMIT",
      "This conversation has reached its message limit. Please return later for a new session.",
      429,
    );
  session.recentRequests = session.recentRequests.filter(
    (time) => time > now - 60000,
  );
  state.globalRequests = (
    durableGet<number[]>("budget", "chat") ?? state.globalRequests
  ).filter((time) => time > now - 60000);
  if (
    session.recentRequests.length >= settings.requestsPerMinute ||
    state.globalRequests.length >= settings.globalRequestsPerMinute ||
    state.active >= settings.maxConcurrent
  )
    throw new ChatError(
      "RATE_LIMIT",
      "The assistant needs a short pause. Please try again in a minute.",
      429,
    );
  session.recentRequests.push(now);
  state.globalRequests.push(now);
  durablePut("budget", "chat", state.globalRequests, now + 60_000);
  session.requests.set(requestId, now);
  session.failedRequests.delete(requestId);
  session.busy = true;
  state.active++;
  if (retry) session.messages.splice(existingUserIndex + 1);
  else session.messages.push({ id: requestId, role: "user", text: message });
  persistSession(session);
  let released = false;
  return () => {
    if (!released) {
      released = true;
      session.busy = false;
      state.active = Math.max(0, state.active - 1);
      persistSession(session);
    }
  };
}
export function proposeContext(
  session: GuestSession,
  patch: Partial<BusinessInput>,
): BusinessContext {
  const next = businessInputSchema.parse({
    businessName: patch.businessName ?? session.context.businessName,
    category: patch.category ?? session.context.category,
    offer: patch.offer ?? session.context.offer,
    audience: patch.audience ?? session.context.audience,
    goals: patch.goals ?? session.context.goals,
  });
  const changed = (Object.keys(next) as (keyof BusinessInput)[]).some(
    (key) => next[key] !== session.context[key],
  );
  if (changed)
    session.context = {
      ...next,
      confirmed: false,
      version: session.context.version + 1,
    };
  persistSession(session);
  return session.context;
}
export function saveContext(
  session: GuestSession,
  input: BusinessInput,
  version: number,
  confirmed: boolean,
): BusinessContext {
  if (session.busy)
    throw new ChatError(
      "CONFLICT",
      "Wait for the current reply or stop it before editing your business details.",
      409,
    );
  if (version !== session.context.version)
    throw new ChatError(
      "CONFLICT",
      "Your business details changed. Review the latest version and try again.",
      409,
    );
  const next = businessInputSchema.parse(input);
  if (confirmed && Object.values(next).some((value) => !value.trim()))
    throw new ChatError(
      "INCOMPLETE_CONTEXT",
      "Please provide all five business details before confirming.",
      422,
    );
  session.context = {
    ...next,
    confirmed,
    version: session.context.version + 1,
  };
  persistSession(session);
  return session.context;
}
