"use client";
import {
  createContext,
  useContext,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { AnalysisState } from "@/contracts/analysis";
import { useConversation } from "@/features/chat/chat-provider";
import { useGoogleConnection } from "@/features/google/google-provider";
const idle: AnalysisState = { status: "idle", stage: null, report: null };
export const analysisStageLabels = {
  queued: "Waiting to start",
  profile: "Reviewing profile details",
  reviews: "Reading available reviews",
  photos: "Inspecting available photos",
  report: "Preparing your report",
};
type Shared = {
  state: AnalysisState;
  loading: boolean;
  error: string | null;
  action: boolean;
  start: () => Promise<void>;
  cancel: () => Promise<void>;
  refresh: () => Promise<void>;
  elapsedSeconds: number;
};
const Context = createContext<Shared | null>(null);
export function AnalysisProvider({ children }: { children: ReactNode }) {
  const chat = useConversation(),
    google = useGoogleConnection();
  const identity = JSON.stringify([
    chat.context.version,
    google.status?.connection,
    google.status?.selectedProfile,
  ]);
  const current = useRef(identity);
  useLayoutEffect(() => {
    current.current = identity;
  }, [identity]);
  const generation = useRef(0),
    mutation = useRef(false),
    began = useRef(0);
  const [stateOwner, setStateOwner] = useState(identity);
  const [state, setState] = useState<AnalysisState>(idle),
    [loading, setLoading] = useState(true),
    [error, setError] = useState<string | null>(null),
    [action, setAction] = useState(false),
    [elapsedSeconds, setElapsed] = useState(0);
  const request = useCallback(async (path = "", method = "GET") => {
    const response = await fetch(`/api/analysis${path}`, {
      method,
      cache: "no-store",
      ...(method === "POST"
        ? { headers: { "Content-Type": "application/json" }, body: "{}" }
        : {}),
      signal: AbortSignal.timeout(15000),
    });
    const body = await response.json();
    if (!response.ok)
      throw new Error(
        body?.error?.message ||
          "We couldn't load your analysis. Please try again.",
      );
    return body as AnalysisState;
  }, []);
  const refresh = useCallback(async () => {
    const key = current.current,
      version = generation.current;
    try {
      const next = await request();
      if (key === current.current && version === generation.current) {
        setState(next);
        setStateOwner(key);
        setError(null);
      }
    } catch (cause) {
      if (key === current.current && version === generation.current)
        setError(
          cause instanceof Error
            ? cause.message
            : "We couldn't load your analysis.",
        );
    } finally {
      if (key === current.current && version === generation.current)
        setLoading(false);
    }
  }, [request]);
  useEffect(() => {
    if (chat.loading || google.loading) return;
    let disposed = false;
    const counter = generation;
    counter.current++;
    queueMicrotask(() => {
      if (!disposed) {
        setState(idle);
        setLoading(true);
        setError(null);
        void refresh();
      }
    });
    return () => {
      disposed = true;
      counter.current++;
    };
  }, [identity, refresh, chat.loading, google.loading]);
  useEffect(() => {
    if (state.status !== "running") return;
    const timer = setInterval(() => void refresh(), 1500);
    return () => clearInterval(timer);
  }, [state.status, refresh]);
  useEffect(() => {
    if (state.status !== "running") {
      began.current = 0;
      return;
    }
    began.current = state.startedAt ? Date.parse(state.startedAt) : Date.now();
    const timer = setInterval(
      () => setElapsed(Math.floor((Date.now() - began.current) / 1000)),
      1000,
    );
    return () => clearInterval(timer);
  }, [state.status, state.startedAt]);
  async function mutate(path: string) {
    if (mutation.current) return;
    mutation.current = true;
    setAction(true);
    const key = current.current;
    generation.current++;
    try {
      const next = await request(path, "POST");
      if (key === current.current) {
        setState(next);
        setStateOwner(key);
        setError(null);
        setElapsed(0);
      }
    } catch (cause) {
      if (key === current.current)
        setError(
          cause instanceof Error
            ? cause.message
            : "We couldn't update your analysis.",
        );
    } finally {
      mutation.current = false;
      setAction(false);
    }
  }
  return (
    <Context.Provider
      value={{
        state: stateOwner === identity ? state : idle,
        loading,
        error,
        action,
        start: () => mutate("/start"),
        cancel: () => mutate("/cancel"),
        refresh,
        elapsedSeconds,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useAnalysis() {
  const value = useContext(Context);
  if (!value) throw new Error("AnalysisProvider missing");
  return value;
}
