import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resolveSession, type GuestSession } from "../../src/server/chat/store";
import { demoProfile } from "../../src/server/google/demo";

const mocks = vi.hoisted(() => ({
  selected: null as unknown,
  generate: vi.fn(),
  live: vi.fn(),
  retrieve: vi.fn(),
  restore: null as unknown,
  model: vi.fn(),
}));
vi.mock("../../src/server/storage/durable", () => ({
  durableGet: (namespace: string) =>
    namespace === "analysis" ? mocks.restore : undefined,
  durablePut: vi.fn(),
  durableDelete: vi.fn(),
  durableTouchGuest: vi.fn(),
}));
vi.mock("../../src/server/google/service", () => ({
  retrieveGoogleEvidence: mocks.retrieve,
  googleStatus: () => ({
    connection: mocks.selected
      ? (mocks.selected as { source?: string }).source === "google"
        ? "connected"
        : "demo"
      : "disconnected",
    selectedProfile: mocks.selected,
  }),
}));
vi.mock("../../src/server/analysis/model", () => ({
  generateDemoSections: mocks.generate,
  generateGoogleSections: mocks.live,
  analysisModel: mocks.model,
}));
import {
  analysisStatus,
  cancelAnalysis,
  startAnalysis,
} from "../../src/server/analysis/service";

let guest: GuestSession;
let complete: (value: unknown) => void;
const sections = {
  businessOverview: [{ text: "Fictional business", evidence: ["profile"] }],
  profileReview: [{ text: "Sample", evidence: ["profile"] }],
  customerReviewInsights: [{ text: "Sample", evidence: ["review-1"] }],
  photoInsights: [{ text: "Illustration", evidence: ["photo-1"] }],
  problemsIdentified: [{ text: "Sample", evidence: ["review-2"] }],
  optimizationSuggestions: [{ text: "Sample", evidence: ["review-2"] }],
  suggestedReviewResponses: [{ text: "Draft", evidence: ["review-1"] }],
  suggestedNextSteps: [{ text: "Sample", evidence: ["profile"] }],
};
beforeEach(() => {
  guest = resolveSession(undefined, true);
  guest.context = {
    businessName: "Synthetic",
    category: "Shop",
    offer: "Fruit",
    audience: "Families",
    goals: "Enquiries",
    confirmed: true,
    version: 1,
  };
  mocks.selected = demoProfile(
    "accounts/900000000000000001",
    "locations/900000000000000101",
  );
  mocks.restore = null;
  mocks.retrieve.mockReset();
  mocks.live.mockReset();
  mocks.model.mockReset().mockReturnValue({});
  mocks.generate.mockReset().mockImplementation(
    () =>
      new Promise((resolve) => {
        complete = resolve;
      }),
  );
});
afterEach(() => {
  vi.useRealTimers();
});

describe("demo analysis ownership and cancellation", () => {
  it("requires a selected demo profile", () => {
    mocks.selected = null;
    expect(() => startAnalysis(guest)).toThrow(
      "select a Google or demo profile",
    );
    expect(mocks.generate).not.toHaveBeenCalled();
  });
  it("allows only the owner's selected profile and discards an in-flight result after cancellation", async () => {
    expect(startAnalysis(guest).status).toBe("running");
    expect(startAnalysis(guest).status).toBe("running");
    expect(mocks.generate).toHaveBeenCalledTimes(1);
    const other = resolveSession(undefined, true);
    expect(analysisStatus(other).status).toBe("idle");
    expect(cancelAnalysis(other).status).toBe("idle");
    expect(cancelAnalysis(guest).status).toBe("cancelled");
    complete(sections);
    await vi.waitFor(() =>
      expect(analysisStatus(guest).status).toBe("cancelled"),
    );
    expect(analysisStatus(guest).report).toBeNull();
  });
  it("invalidates results when selected profile or confirmed context changes", async () => {
    startAnalysis(guest);
    guest.context.version++;
    expect(analysisStatus(guest).status).toBe("idle");
    complete(sections);
    await vi.waitFor(() => expect(analysisStatus(guest).report).toBeNull());
  });
  it("times out even when the provider ignores abort, and never accepts late results", async () => {
    vi.useFakeTimers();
    startAnalysis(guest);
    await vi.advanceTimersByTimeAsync(55_000);
    expect(analysisStatus(guest)).toMatchObject({
      status: "cancelled",
      report: null,
    });
    complete(sections);
    await Promise.resolve();
    expect(analysisStatus(guest)).toMatchObject({
      status: "cancelled",
      report: null,
    });
  });
  it("releases stuck request capacity only after the actual provider promise settles", async () => {
    const resolvers: ((value: unknown) => void)[] = [];
    mocks.generate.mockImplementation(
      () => new Promise((resolve) => resolvers.push(resolve)),
    );
    const guests = Array.from({ length: 4 }, () => {
      const next = resolveSession(undefined, true);
      next.context = { ...guest.context };
      return next;
    });
    guests.forEach(startAnalysis);
    guests.forEach(cancelAnalysis);
    await Promise.resolve();
    const extra = resolveSession(undefined, true);
    extra.context = { ...guest.context };
    expect(() => startAnalysis(extra)).toThrow("Analysis is busy");
    resolvers.forEach((resolve) => resolve(sections));
    await vi.waitFor(() => expect(startAnalysis(extra).status).toBe("running"));
    resolvers.at(-1)?.(sections);
    await vi.waitFor(() =>
      expect(analysisStatus(extra).status).toBe("complete"),
    );
  });
});

it("runs the authorized Google evidence branch and never substitutes demo fixtures", async () => {
  mocks.selected = { ...(mocks.selected as object), source: "google" };
  const evidence = {
    reviews: [
      {
        id: "review-1",
        rating: 5,
        text: "Synthetic Google evidence",
        date: "2026-12-27",
      },
    ],
    photos: [],
    reviewsComplete: true,
    mediaComplete: false,
    warnings: ["Photos unavailable"],
    collectedAt: "2026-12-27",
  };
  mocks.retrieve.mockResolvedValue(evidence);
  mocks.live.mockResolvedValue(sections);
  startAnalysis(guest);
  await vi.waitFor(() => expect(analysisStatus(guest).status).toBe("complete"));
  const report = analysisStatus(guest).report!;
  expect(report.source).toBe("google");
  expect(report.reviews).toEqual(evidence.reviews);
  expect(report.photos).toEqual([]);
  expect(report.coverage.photosAnalyzed).toBe(0);
  expect(mocks.generate).not.toHaveBeenCalled();
  expect(analysisStatus(resolveSession(undefined, true)).report).toBeNull();
});
it("drops a late live result after selection changes", async () => {
  mocks.selected = { ...(mocks.selected as object), source: "google" };
  mocks.retrieve.mockResolvedValue({
    reviews: [],
    photos: [],
    reviewsComplete: true,
    mediaComplete: true,
    warnings: [],
    collectedAt: "2026-12-27",
  });
  let done!: (value: unknown) => void;
  mocks.live.mockImplementation(
    () =>
      new Promise((resolve) => {
        done = resolve;
      }),
  );
  startAnalysis(guest);
  await vi.waitFor(() => expect(mocks.live).toHaveBeenCalled());
  mocks.selected = null;
  done(sections);
  await vi.waitFor(() => expect(analysisStatus(guest).status).toBe("idle"));
  expect(analysisStatus(guest).report).toBeNull();
});

it("restores an interrupted running analysis as failed without replaying provider work", () => {
  const profile = mocks.selected as {
    accountName: string;
    name: string;
    retrievedAt: string;
  };
  mocks.restore = {
    id: "saved-job",
    profileKey: `${profile.accountName}:${profile.name}:${profile.retrievedAt}`,
    contextVersion: guest.context.version,
    status: "running",
    stage: "photos",
    report: null,
  };
  expect(analysisStatus(guest)).toMatchObject({
    status: "failed",
    stage: null,
    report: null,
    error: expect.stringContaining("server restart"),
  });
  expect(mocks.generate).not.toHaveBeenCalled();
  expect(mocks.live).not.toHaveBeenCalled();
});

it("archives an existing completed report once when upgrading current-report-only storage", () => {
  const profile = mocks.selected as {
    accountName: string;
    name: string;
    retrievedAt: string;
  };
  const id = randomUUID();
  mocks.restore = {
    id,
    profileKey: `${profile.accountName}:${profile.name}:${profile.retrievedAt}`,
    contextVersion: guest.context.version,
    status: "complete",
    stage: null,
    report: {
      source: "demo",
      profile,
      generatedAt: "2026-12-27",
      coverage: { reviews: 0, photosAvailable: 0, photosAnalyzed: 0 },
      reviews: [],
      photos: [],
      sections,
    },
  };
  expect(analysisStatus(guest)).toMatchObject({
    status: "complete",
    report: { id },
  });
  expect(analysisStatus(guest).report?.id).toBe(id);
  expect(mocks.generate).not.toHaveBeenCalled();
});
