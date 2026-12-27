"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type {
  GoogleAccount,
  GoogleAccountsResponse,
  GoogleLocation,
  GoogleLocationsResponse,
  GoogleProfile,
  GoogleStatus,
} from "@/contracts/google";
import { interfaceLimits } from "@/config/features";
import { useConversation } from "@/features/chat/chat-provider";

const DRAFT_KEY = "branvidia_google_return_draft";
const DRAFT_TTL_MS = 10 * 60 * 1000;

type GoogleState = {
  status: GoogleStatus | null;
  loading: boolean;
  working: boolean;
  error: string | null;
  notice: string | null;
  accounts: GoogleAccount[] | null;
  accountsComplete: boolean;
  locations: GoogleLocation[] | null;
  locationsComplete: boolean;
  locationsLoading: boolean;
  accountName: string;
  locationName: string;
  setLocationName: (value: string) => void;
  chooseAccount: (value: string) => Promise<void>;
  reload: () => Promise<void>;
  connect: () => Promise<void>;
  useDemo: () => Promise<void>;
  decline: () => Promise<void>;
  disconnect: () => Promise<void>;
  selectProfile: () => Promise<void>;
};

class GoogleRequestError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

async function requestGoogle<T>(
  path: string,
  body?: object,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(`/api/google/${path}`, {
    method: body ? "POST" : "GET",
    cache: "no-store",
    ...(body
      ? {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {}),
    signal: signal
      ? AbortSignal.any([
          signal,
          AbortSignal.timeout(interfaceLimits.googleTimeoutMs),
        ])
      : AbortSignal.timeout(interfaceLimits.googleTimeoutMs),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new GoogleRequestError(
      typeof data?.error?.code === "string"
        ? data.error.code
        : "GOOGLE_UNAVAILABLE",
      typeof data?.error?.message === "string"
        ? data.error.message
        : "Google could not be reached. You can keep chatting or try again.",
    );
  }
  return data as T;
}

const Context = createContext<GoogleState | null>(null);

export function GoogleProvider({ children }: { children: ReactNode }) {
  const chat = useConversation();
  const [status, setStatus] = useState<GoogleStatus | null>(null);
  const [selectedForVersion, setSelectedForVersion] = useState<number | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [accounts, setAccounts] = useState<GoogleAccount[] | null>(null);
  const [locations, setLocations] = useState<GoogleLocation[] | null>(null);
  const [accountsComplete, setAccountsComplete] = useState(true);
  const [locationsComplete, setLocationsComplete] = useState(true);
  const [locationsLoading, setLocationsLoading] = useState(false);
  const [accountName, setAccountName] = useState("");
  const [locationName, setLocationName] = useState("");
  const revision = useRef(0);
  const locationRevision = useRef(0);
  const activeMutation = useRef(false);
  const restoredDraft = useRef(false);
  const pendingContextRefresh = useRef(false);
  const loadedContext = useRef<string | null>(null);
  const currentContext = useRef({
    version: chat.context.version,
    confirmed: chat.context.confirmed,
  });
  const accountListLoaded = useRef(false);

  useLayoutEffect(() => {
    currentContext.current = {
      version: chat.context.version,
      confirmed: chat.context.confirmed,
    };
  }, [chat.context.version, chat.context.confirmed]);

  const showError = useCallback((cause: unknown) => {
    if (
      cause instanceof GoogleRequestError &&
      cause.code === "GOOGLE_RECONNECT_REQUIRED"
    ) {
      setStatus((previous) =>
        previous
          ? {
              ...previous,
              connection: "reconnect_required",
              selectedProfile: null,
            }
          : previous,
      );
      setAccounts(null);
      setLocations(null);
      setAccountName("");
      setLocationName("");
    }
    setError(
      cause instanceof GoogleRequestError
        ? cause.message
        : "Google could not be reached. You can keep chatting or try again.",
    );
  }, []);

  const reload = useCallback(
    async (signal?: AbortSignal, preserveLists = false) => {
      if (activeMutation.current) {
        if (preserveLists) pendingContextRefresh.current = true;
        return;
      }
      const version = ++revision.current;
      const businessVersion = currentContext.current.version;
      if (!preserveLists) ++locationRevision.current;
      setLoading(true);
      setError(null);
      try {
        const next = await requestGoogle<GoogleStatus>(
          "status",
          undefined,
          signal,
        );
        if (
          version !== revision.current ||
          signal?.aborted ||
          businessVersion !== currentContext.current.version
        )
          return;
        setStatus(next);
        setSelectedForVersion(next.selectedProfile ? businessVersion : null);
        const profileConnection = ["connected", "demo"].includes(
          next.connection,
        );
        if (!preserveLists || !profileConnection) {
          setAccounts(null);
          accountListLoaded.current = false;
          setLocations(null);
          setAccountName("");
          setLocationName("");
          setLocationsLoading(false);
        }
        if (
          profileConnection &&
          (!preserveLists || !accountListLoaded.current)
        ) {
          const result = await requestGoogle<GoogleAccountsResponse>(
            "accounts",
            undefined,
            signal,
          );
          if (version !== revision.current || signal?.aborted) return;
          setAccounts(result.accounts);
          accountListLoaded.current = true;
          setAccountsComplete(result.complete);
        }
      } catch (cause) {
        if (version === revision.current && !signal?.aborted) showError(cause);
      } finally {
        if (version === revision.current && !signal?.aborted) setLoading(false);
      }
    },
    [showError],
  );

  useEffect(() => {
    if (chat.loading) return;
    const contextKey = `${chat.context.version}:${chat.context.confirmed}`;
    const changed =
      loadedContext.current !== null && loadedContext.current !== contextKey;
    loadedContext.current = contextKey;
    const controller = new AbortController();
    queueMicrotask(() => {
      if (controller.signal.aborted) return;
      if (changed) {
        setStatus((previous) =>
          previous ? { ...previous, selectedProfile: null } : previous,
        );
        setSelectedForVersion(null);
        setNotice(
          chat.context.confirmed
            ? "Business details updated. Choose a profile for this summary."
            : "Your business details changed. Review and confirm the updated summary before choosing a profile.",
        );
      }
      void reload(controller.signal, changed);
    });
    return () => controller.abort();
  }, [chat.loading, chat.context.version, chat.context.confirmed, reload]);

  function finishMutation() {
    activeMutation.current = false;
    setWorking(false);
    if (pendingContextRefresh.current) {
      pendingContextRefresh.current = false;
      void reload(undefined, true);
    }
  }

  useEffect(() => {
    if (chat.loading || restoredDraft.current) return;
    restoredDraft.current = true;
    const url = new URL(window.location.href);
    const result = url.searchParams.get("google");
    if (!["connected", "cancelled", "error"].includes(result ?? "")) return;
    try {
      const raw = sessionStorage.getItem(DRAFT_KEY);
      sessionStorage.removeItem(DRAFT_KEY);
      if (raw) {
        const saved: unknown = JSON.parse(raw);
        if (
          saved &&
          typeof saved === "object" &&
          "draft" in saved &&
          "createdAt" in saved &&
          typeof saved.draft === "string" &&
          saved.draft.length <= interfaceLimits.draftCharacters &&
          typeof saved.createdAt === "number" &&
          Date.now() - saved.createdAt >= 0 &&
          Date.now() - saved.createdAt <= DRAFT_TTL_MS &&
          !chat.draft
        )
          chat.setDraft(saved.draft);
      }
    } catch {
      // Browser storage can be unavailable; server-owned conversation still restores.
    }
    const returnNotice =
      result === "connected"
        ? "Google authorization returned. Choose a Business Profile to continue."
        : result === "cancelled"
          ? "Google connection was cancelled. Your conversation is still here."
          : "Google connection did not finish. Review the connection message or try again.";
    queueMicrotask(() => setNotice(returnNotice));
    url.searchParams.delete("google");
    window.history.replaceState(
      window.history.state,
      "",
      url.pathname + url.search + url.hash,
    );
  }, [chat]);

  const chooseAccount = useCallback(async (value: string) => {
    if (activeMutation.current || loading) return;
    const version = ++locationRevision.current;
    setAccountName(value);
    setLocationName("");
    setLocations(null);
    setError(null);
    if (!value) {
      setLocationsLoading(false);
      return;
    }
    setLocationsLoading(true);
    try {
      const next = await requestGoogle<GoogleLocationsResponse>(
        `locations?accountName=${encodeURIComponent(value)}`,
      );
      if (version !== locationRevision.current) return;
      setLocations(next.locations);
      setLocationsComplete(next.complete);
    } catch (cause) {
      if (version === locationRevision.current) showError(cause);
    } finally {
      if (version === locationRevision.current) setLocationsLoading(false);
    }
  }, [loading, showError]);

  useEffect(() => {
    if (!loading && !working && accounts?.length === 1 && !accountName) queueMicrotask(() => void chooseAccount(accounts[0].name));
  }, [accounts, accountName, loading, working, chooseAccount]);

  async function connect() {
    if (
      activeMutation.current ||
      loading ||
      chat.busy ||
      !chat.context.confirmed
    )
      return;
    activeMutation.current = true;
    const businessVersion = currentContext.current.version;
    setWorking(true);
    setError(null);
    setNotice(null);
    try {
      const next = await requestGoogle<{ authorizationUrl: string }>("start", {
        consent: true,
        contextVersion: chat.context.version,
      });
      if (
        businessVersion !== currentContext.current.version ||
        !currentContext.current.confirmed
      )
        return;
      const target = new URL(next.authorizationUrl);
      if (
        target.origin !== "https://accounts.google.com" ||
        target.username ||
        target.password
      )
        throw new Error("Invalid authorization destination");
      try {
        sessionStorage.setItem(
          DRAFT_KEY,
          JSON.stringify({ draft: chat.draft, createdAt: Date.now() }),
        );
      } catch {
        // OAuth can still proceed when browser storage is disabled.
      }
      window.location.assign(target.href);
    } catch (cause) {
      showError(cause);
    } finally {
      finishMutation();
    }
  }

  async function decline() {
    if (activeMutation.current || loading) return;
    activeMutation.current = true;
    ++revision.current;
    ++locationRevision.current;
    setWorking(true);
    setError(null);
    try {
      const next = await requestGoogle<GoogleStatus>("decline", {});
      setStatus(next);
      chat.declineGoogle();
      setNotice("You can keep chatting without connecting Google.");
    } catch (cause) {
      showError(cause);
    } finally {
      finishMutation();
    }
  }

  async function useDemo() {
    if (
      activeMutation.current ||
      loading ||
      chat.busy ||
      !chat.context.confirmed
    )
      return;
    activeMutation.current = true;
    const businessVersion = currentContext.current.version;
    ++revision.current;
    ++locationRevision.current;
    setWorking(true);
    setError(null);
    setAccounts(null);
    accountListLoaded.current = false;
    setLocations(null);
    setAccountName("");
    setLocationName("");
    try {
      const next = await requestGoogle<GoogleStatus>("demo", {
        contextVersion: businessVersion,
      });
      if (
        businessVersion !== currentContext.current.version ||
        !currentContext.current.confirmed
      )
        return;
      setStatus(next);
      setSelectedForVersion(null);
      setNotice(
        "Choose a demo profile to explore.",
      );
      const result = await requestGoogle<GoogleAccountsResponse>("accounts");
      if (
        businessVersion !== currentContext.current.version ||
        !currentContext.current.confirmed
      )
        return;
      setAccounts(result.accounts);
      accountListLoaded.current = true;
      setAccountsComplete(result.complete);
    } catch (cause) {
      if (businessVersion === currentContext.current.version) showError(cause);
    } finally {
      finishMutation();
    }
  }

  async function disconnect() {
    if (activeMutation.current || loading) return;
    activeMutation.current = true;
    ++revision.current;
    ++locationRevision.current;
    setWorking(true);
    setError(null);
    try {
      const next = await requestGoogle<GoogleStatus>("disconnect", {});
      setStatus(next);
      setAccounts(null);
      setLocations(null);
      setAccountName("");
      setLocationName("");
      setLocationsLoading(false);
      setNotice(
        status?.connection === "demo"
          ? "Demo closed. No Google authorization was used."
          : "Google is disconnected from this conversation.",
      );
    } catch (cause) {
      showError(cause);
    } finally {
      finishMutation();
    }
  }

  async function selectProfile() {
    if (
      activeMutation.current ||
      loading ||
      locationsLoading ||
      !accountName ||
      !locationName ||
      chat.busy ||
      !chat.context.confirmed
    )
      return;
    activeMutation.current = true;
    const businessVersion = currentContext.current.version;
    setWorking(true);
    setError(null);
    try {
      const next = await requestGoogle<{ profile: GoogleProfile }>("select", {
        accountName,
        locationName,
      });
      if (
        businessVersion !== currentContext.current.version ||
        !currentContext.current.confirmed
      )
        return;
      setStatus((previous) =>
        previous
          ? { ...previous, selectedProfile: next.profile, issue: undefined }
          : previous,
      );
      setSelectedForVersion(businessVersion);
      window.dispatchEvent(new Event("branvidia:profile-selected"));
      setNotice(
        next.profile.source === "demo"
          ? "Demo profile selected. Open Your report to see analysis progress and findings."
          : "Profile selected. Open Your report to see analysis progress and findings.",
      );
    } catch (cause) {
      if (businessVersion === currentContext.current.version) showError(cause);
    } finally {
      finishMutation();
    }
  }

  return (
    <Context.Provider
      value={{
        status:
          status &&
          (!chat.context.confirmed ||
            selectedForVersion !== chat.context.version)
            ? { ...status, selectedProfile: null }
            : status,
        loading,
        working,
        error,
        notice,
        accounts,
        accountsComplete,
        locations,
        locationsComplete,
        locationsLoading,
        accountName,
        locationName,
        setLocationName,
        chooseAccount,
        reload,
        connect,
        useDemo,
        decline,
        disconnect,
        selectProfile,
      }}
    >
      {children}
    </Context.Provider>
  );
}

export function useGoogleConnection() {
  const state = useContext(Context);
  if (!state) throw new Error("Google connection provider is missing.");
  return state;
}
