import { it, expect, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
it("restores an interrupted durable chat with retry state and owner isolation", async () => {
  const directory = mkdtempSync(join(tmpdir(), "branvidia-chat-recovery-"));
  vi.stubEnv("DATA_DIRECTORY", directory);
  vi.stubEnv("APP_URL", "http://localhost:3000");
  try {
    const store = await import("@/server/chat/store");
    const guest = store.resolveSession(undefined, true);
    const token = store.signSessionId(guest.id);
    store.reserveTurn(guest, "synthetic-request", "Synthetic business details");
    guest.messages.push({
      id: "partial-answer",
      role: "assistant",
      text: "Partial response",
    });
    store.persistSession(guest);
    // Drop the process-local cache to exercise the exact database hydration path.
    const globalStore = globalThis as typeof globalThis & {
      __branvidiaChat?: { sessions: Map<string, unknown> };
    };
    globalStore.__branvidiaChat?.sessions.clear();
    const restored = store.resolveSession(token);
    expect(restored.busy).toBe(false);
    expect(restored.messages.at(-1)?.interrupted).toBe(true);
    expect(restored.failedRequests.has("synthetic-request")).toBe(true);
    const release = store.reserveTurn(
      restored,
      "synthetic-request",
      "Synthetic business details",
    );
    expect(restored.messages.filter((m) => m.role === "user")).toHaveLength(1);
    release();
    expect(() =>
      store.resolveSession("another-guest.invalid-signature"),
    ).toThrow();
    expect(store.resolveSession(undefined, true).messages).toHaveLength(0);
  } finally {
    vi.unstubAllEnvs();
    rmSync(directory, { recursive: true, force: true });
  }
});
