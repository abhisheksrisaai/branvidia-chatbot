import { randomUUID } from "node:crypto";
import { beforeEach, expect, it, vi } from "vitest";
import type { GuestSession } from "../../src/server/chat/store";
import type { AnalysisReport } from "../../src/contracts/analysis";
import { demoProfile } from "../../src/server/google/demo";
const state = vi.hoisted(() => ({
  session: null as unknown,
  records: new Map<string, unknown>(),
}));
vi.mock("../../src/server/chat/request-session", () => ({
  requestSession: async () => state.session,
}));
vi.mock("../../src/server/storage/durable", () => ({
  durableGet: (namespace: string, owner: string) =>
    structuredClone(state.records.get(`${namespace}:${owner}`)),
  durablePut: (namespace: string, owner: string, value: unknown) =>
    state.records.set(`${namespace}:${owner}`, structuredClone(value)),
  durableDelete: (namespace: string, owner: string) =>
    state.records.delete(`${namespace}:${owner}`),
}));
import { saveAnalysisSnapshot } from "../../src/server/analysis/history";
import { GET as list } from "../../src/app/api/analysis/history/route";
import {
  GET as detail,
  DELETE as remove,
} from "../../src/app/api/analysis/history/[id]/route";
const guest = () =>
  ({ id: randomUUID(), expiresAt: Date.now() + 60000 }) as GuestSession;
const report: AnalysisReport = {
  source: "demo",
  profile: demoProfile("accounts/900000000000000001", "locations/900000000000000101"),
  generatedAt: "2026-12-27",
  sections: { businessOverview: [], profileReview: [], customerReviewInsights: [], photoInsights: [], problemsIdentified: [], optimizationSuggestions: [], suggestedReviewResponses: [], suggestedNextSteps: [] },
  coverage: { reviews: 0, photosAvailable: 0, photosAnalyzed: 0 },
  reviews: [], photos: [],
};

beforeEach(() => {
  state.records.clear();
  state.session = guest();
});
it("lists and retrieves only the owning guest's reports independently of selected profile", async () => {
  const id = randomUUID();
  saveAnalysisSnapshot(state.session as GuestSession, report, id);
  const response = await list(
    new Request("http://localhost:3000/api/analysis/history"),
  );
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect((await response.json()).reports).toHaveLength(1);
  expect(
    (
      await detail(new Request("http://localhost:3000"), {
        params: Promise.resolve({ id }),
      })
    ).status,
  ).toBe(200);
  state.session = guest();
  expect(
    (
      await detail(new Request("http://localhost:3000"), {
        params: Promise.resolve({ id }),
      })
    ).status,
  ).toBe(404);
  expect(
    (
      await remove(
        new Request("http://localhost:3000", {
          method: "DELETE",
          headers: { Origin: "http://localhost:3000" },
        }),
        { params: Promise.resolve({ id }) },
      )
    ).status,
  ).toBe(404);
});
it("rejects cross-origin deletion and invalid pagination without removing the report", async () => {
  const id = randomUUID();
  saveAnalysisSnapshot(state.session as GuestSession, report, id);
  expect(
    (
      await remove(
        new Request("http://localhost:3000", {
          method: "DELETE",
          headers: { Origin: "https://evil.example" },
        }),
        { params: Promise.resolve({ id }) },
      )
    ).status,
  ).toBe(403);
  expect(
    (
      await list(
        new Request("http://localhost:3000/api/analysis/history?limit=1000"),
      )
    ).status,
  ).toBe(400);
  expect(
    (
      await list(
        new Request("http://localhost:3000/api/analysis/history?owner=other"),
      )
    ).status,
  ).toBe(400);
  expect(
    (
      await detail(new Request("http://localhost:3000"), {
        params: Promise.resolve({ id }),
      })
    ).status,
  ).toBe(200);
  expect(
    (
      await remove(
        new Request("http://localhost:3000", {
          method: "DELETE",
          headers: { Origin: "http://localhost:3000" },
        }),
        { params: Promise.resolve({ id }) },
      )
    ).status,
  ).toBe(200);
  expect(
    (
      await detail(new Request("http://localhost:3000"), {
        params: Promise.resolve({ id }),
      })
    ).status,
  ).toBe(404);
});
