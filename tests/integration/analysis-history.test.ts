import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { GuestSession } from "../../src/server/chat/store";
import type { AnalysisReport } from "../../src/contracts/analysis";
import { demoProfile } from "../../src/server/google/demo";
const records = vi.hoisted(
  () => new Map<string, { value: unknown; expiresAt: number }>(),
);
vi.mock("../../src/server/storage/durable", () => ({
  durableTouchGuest: vi.fn(),
  durableGet: (namespace: string, owner: string) => {
    const row = records.get(`${namespace}:${owner}`);
    return row && row.expiresAt > Date.now()
      ? structuredClone(row.value)
      : undefined;
  },
  durablePut: (
    namespace: string,
    owner: string,
    value: unknown,
    expiresAt: number,
  ) =>
    records.set(`${namespace}:${owner}`, {
      value: structuredClone(value),
      expiresAt,
    }),
  durableDelete: (namespace: string, owner: string) =>
    records.delete(`${namespace}:${owner}`),
}));
import {
  saveAnalysisSnapshot,
  getSavedAnalysis,
  listSavedAnalyses,
  deleteSavedAnalysis,
  clearGoogleAnalysisHistory,
  HISTORY_LIMIT,
} from "../../src/server/analysis/history";
function guest(): GuestSession {
  return { id: randomUUID(), expiresAt: Date.now() + 60000 } as GuestSession;
}
function report(
  title = "Synthetic business",
  source: "demo" | "google" = "demo",
): AnalysisReport {
  return {
    source,
    profile: {
      ...demoProfile(
        "accounts/900000000000000001",
        "locations/900000000000000101",
      ),
      source,
      title,
    },
    generatedAt: new Date().toISOString(),
    coverage: { reviews: 0, photosAvailable: 0, photosAnalyzed: 0 },
    reviews: [],
    photos: [],
    sections: {
      businessOverview: [],
      profileReview: [],
      customerReviewInsights: [],
      photoInsights: [],
      problemsIdentified: [],
      optimizationSuggestions: [],
      suggestedReviewResponses: [],
      suggestedNextSteps: [],
    },
  };
}
beforeEach(() => records.clear());
describe("owner-scoped immutable analysis history", () => {
  it("preserves distinct reruns and prevents mutation or cross-guest retrieval/deletion", () => {
    const owner = guest(),
      other = guest(),
      id = randomUUID(),
      second = randomUUID();
    const original = report();
    saveAnalysisSnapshot(owner, original, id);
    original.profile.title = "Changed caller value";
    const fetched = getSavedAnalysis(owner, id);
    fetched.profile.title = "Changed response";
    expect(getSavedAnalysis(owner, id).profile.title).toBe(
      "Synthetic business",
    );
    expect(
      saveAnalysisSnapshot(owner, report("Rewrite attempt"), id).profile.title,
    ).toBe("Synthetic business");
    saveAnalysisSnapshot(owner, report("New run"), second);
    expect(listSavedAnalyses(owner).reports.map((item) => item.id)).toEqual([
      second,
      id,
    ]);
    expect(listSavedAnalyses(other).reports).toEqual([]);
    expect(() => getSavedAnalysis(other, id)).toThrow("unavailable");
    expect(() => deleteSavedAnalysis(other, id)).toThrow("unavailable");
    expect(getSavedAnalysis(owner, id).profile.title).toBe(
      "Synthetic business",
    );
  });
  it("groups businesses by source/account/location and limits paginated history", () => {
    const owner = guest();
    for (let index = 0; index < HISTORY_LIMIT + 3; index++) {
      const item = report(`Business ${index}`, index % 2 ? "google" : "demo");
      item.profile.name = `locations/${index % 3}`;
      saveAnalysisSnapshot(owner, item, randomUUID());
    }
    const page = listSavedAnalyses(owner, 20, 20);
    expect(page.total).toBe(HISTORY_LIMIT);
    expect(page.reports).toHaveLength(20);
    expect(page.businesses).toHaveLength(6);
    expect(
      page.businesses.reduce((sum, item) => sum + item.reportCount, 0),
    ).toBe(HISTORY_LIMIT);
    expect(listSavedAnalyses(owner, 40, 20).reports).toHaveLength(10);
    expect(() => listSavedAnalyses(owner, -1)).toThrow("valid report page");
  });
  it("deletes Google histories on disconnect while retaining labelled demo snapshots", () => {
    const owner = guest(),
      demo = randomUUID(),
      google = randomUUID();
    saveAnalysisSnapshot(owner, report("Demo", "demo"), demo);
    saveAnalysisSnapshot(owner, report("Live", "google"), google);
    clearGoogleAnalysisHistory(owner);
    expect(listSavedAnalyses(owner).reports.map((item) => item.id)).toEqual([
      demo,
    ]);
    expect(() => getSavedAnalysis(owner, google)).toThrow("unavailable");
    deleteSavedAnalysis(owner, demo);
    expect(listSavedAnalyses(owner).total).toBe(0);
  });
  it("rejects expired guests and malformed report IDs without returning records", () => {
    const owner = guest(),
      id = randomUUID();
    saveAnalysisSnapshot(owner, report(), id);
    owner.expiresAt = Date.now() - 1;
    expect(() => getSavedAnalysis(owner, id)).toThrow("expired");
    expect(() => saveAnalysisSnapshot(owner, report(), randomUUID())).toThrow(
      "expired",
    );
    expect(() => getSavedAnalysis(guest(), "../other-guest")).toThrow(
      "valid saved report",
    );
  });
});
