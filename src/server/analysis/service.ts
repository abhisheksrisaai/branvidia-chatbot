import {
  durableGet,
  durablePut,
  durableDelete,
} from "@/server/storage/durable";
import { saveAnalysisSnapshot, deleteSavedAnalysis } from "./history";
import { randomUUID } from "node:crypto";
import { ChatError, type GuestSession } from "@/server/chat/store";
import { googleStatus, retrieveGoogleEvidence } from "@/server/google/service";
import type { AnalysisReport, AnalysisState } from "@/contracts/analysis";
import { demoPhotos, demoReviews } from "./demo";
import {
  analysisModel,
  generateDemoSections,
  generateGoogleSections,
} from "./model";

type Job = {
  startedAt?: string;
  id: string;
  guest: GuestSession;
  profileKey: string;
  contextVersion: number;
  controller: AbortController;
  status: AnalysisState["status"];
  stage: AnalysisState["stage"];
  report: AnalysisReport | null;
  error?: string;
};
type Store = { jobs: Map<string, Job>; active: number; recent: number[] };
const globals = globalThis as typeof globalThis & {
  __branvidiaAnalysis?: Store;
};
const store = (globals.__branvidiaAnalysis ??= {
  jobs: new Map(),
  active: 0,
  recent: [],
});
function persistJob(session: GuestSession, job: Job) {
  const { guest: _guest, controller: _controller, ...saved } = job;
  void _guest;
  void _controller;
  durablePut("analysis", session.id, saved, session.expiresAt);
}
function restoredJob(session: GuestSession) {
  const existing = store.jobs.get(session.id);
  if (existing) return existing;
  const saved = durableGet<Omit<Job, "guest" | "controller">>(
    "analysis",
    session.id,
  );
  if (!saved) return undefined;
  const job: Job = {
    ...saved,
    guest: session,
    controller: new AbortController(),
  };
  if (job.status === "running") {
    job.status = "failed";
    job.stage = null;
    job.error =
      "Analysis was interrupted by a server restart. Please run it again.";
  }
  store.jobs.set(session.id, job);
  persistJob(session, job);
  return job;
}
const idle = (): AnalysisState => ({
  status: "idle",
  stage: null,
  report: null,
});

function selection(session: GuestSession) {
  const google = googleStatus(session);
  if (
    !session.context.confirmed ||
    !["demo", "connected"].includes(google.connection) ||
    !google.selectedProfile
  )
    return null;
  return google.selectedProfile;
}
function profileKey(profile: {
  name: string;
  accountName: string;
  retrievedAt: string;
}) {
  return `${profile.accountName}:${profile.name}:${profile.retrievedAt}`;
}
function current(session: GuestSession, job: Job) {
  const profile = selection(session);
  return (
    store.jobs.get(session.id) === job &&
    session.expiresAt > Date.now() &&
    session.context.version === job.contextVersion &&
    profile &&
    profileKey(profile) === job.profileKey
  );
}
function prune() {
  for (const [id, job] of store.jobs)
    if (job.guest.expiresAt <= Date.now()) {
      job.controller.abort();
      store.jobs.delete(id);
      durableDelete("analysis", id);
    }
}
export function analysisStatus(session: GuestSession): AnalysisState {
  prune();
  const job = restoredJob(session);
  if (!job) return idle();
  if (!current(session, job)) {
    job.controller.abort();
    store.jobs.delete(session.id);
    durableDelete("analysis", session.id);
    return idle();
  }
  // Preserve the last completed report when upgrading from current-report-only storage.
  if (job.status === "complete" && job.report && !job.report.id)
    job.report = saveAnalysisSnapshot(session, job.report, job.id);
  persistJob(session, job);
  return {
    status: job.status,
    stage: job.stage,
    ...(job.startedAt ? { startedAt: job.startedAt } : {}),
    report: job.report,
    ...(job.error ? { error: job.error } : {}),
  };
}
export function startAnalysis(session: GuestSession): AnalysisState {
  prune();
  const profile = selection(session);
  if (!profile)
    throw new ChatError(
      "DEMO_PROFILE_REQUIRED",
      "Confirm your business and select a Google or demo profile before starting analysis.",
      409,
    );
  if (session.busy)
    throw new ChatError(
      "ANALYSIS_BUSY",
      "Wait for the current chat reply before starting analysis.",
      409,
    );
  const previous = store.jobs.get(session.id);
  if (previous?.status === "running" && current(session, previous))
    return analysisStatus(session);
  if (previous) previous.controller.abort();
  analysisModel(); // Fail before accepting work if credentials are missing.
  const now = Date.now();
  store.recent = (
    durableGet<number[]>("analysis-budget", "global") || store.recent
  ).filter((t) => t > now - 60_000);
  if (
    store.active >= 4 ||
    store.recent.length >= 12 ||
    (!previous && store.jobs.size >= 500)
  )
    throw new ChatError(
      "ANALYSIS_BUSY",
      "Analysis is busy. Please try again shortly.",
      429,
    );
  store.recent.push(now);
  durablePut("analysis-budget", "global", store.recent, now + 60_000);
  const job: Job = {
    id: randomUUID(),
    startedAt: new Date().toISOString(),
    guest: session,
    profileKey: profileKey(profile),
    contextVersion: session.context.version,
    controller: new AbortController(),
    status: "running",
    stage: "queued",
    report: null,
  };
  store.jobs.set(session.id, job);
  persistJob(session, job);
  store.active++;
  let timer: ReturnType<typeof setTimeout> | undefined;
  // Keep a concurrency slot until the underlying request actually settles.
  // A provider that ignores abort must not allow unlimited orphaned requests.
  const advance = (stage: NonNullable<AnalysisState["stage"]>) => {
    if (!current(session, job) || job.controller.signal.aborted) return;
    job.stage = stage; persistJob(session, job);
  };
  const request = (async () => {
    advance("profile");
    if (profile.source === "demo") {
      advance("reviews");
      advance("photos");
      return { sections: await generateDemoSections(profile, job.controller.signal, undefined, () => advance("report")), evidence: null };
    }
    const evidence = await retrieveGoogleEvidence(session, job.controller.signal, advance);
    if (!current(session, job)) throw new Error("Selection changed");
    return { sections: await generateGoogleSections(profile, evidence, job.controller.signal, undefined, () => advance("report")), evidence };
  })();
  void request.then(
    () => {
      store.active = Math.max(0, store.active - 1);
    },
    () => {
      store.active = Math.max(0, store.active - 1);
    },
  );
  void (async () => {
    try {
      // A single multimodal inference sees both review text and image bytes together.
      const { sections, evidence } = await Promise.race([
        request,
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => {
              job.controller.abort();
              reject(new Error("Analysis timeout"));
            },
            profile.source === "demo" ? 55_000 : 120_000,
          );
          job.controller.signal.addEventListener(
            "abort",
            () => reject(new Error("Analysis stopped")),
            { once: true },
          );
        }),
      ]);
      if (!current(session, job) || job.controller.signal.aborted) return;
      job.report = evidence
        ? {
            source: "google",
            profile,
            generatedAt: new Date().toISOString(),
            coverage: {
              reviews: evidence.reviews.length,
              photosAvailable: evidence.photos.length,
              photosAnalyzed: evidence.photos.filter((p) => p.image).length,
              reviewsComplete: evidence.reviewsComplete,
              mediaComplete: evidence.mediaComplete,
              collectedAt: evidence.collectedAt,
              warnings: evidence.warnings,
            },
            reviews: evidence.reviews,
            photos: evidence.photos.map(({ id, caption, url }) => ({
              id,
              caption,
              url,
            })),
            sections,
          }
        : {
            source: "demo",
            profile,
            generatedAt: new Date().toISOString(),
            coverage: {
              reviews: demoReviews.length,
              photosAvailable: demoPhotos.length,
              photosAnalyzed: demoPhotos.length,
            },
            reviews: demoReviews.map((r) => ({ ...r })),
            photos: demoPhotos.map(({ id, caption, url }) => ({
              id,
              caption,
              url,
            })),
            sections,
          };
      job.report = saveAnalysisSnapshot(session, job.report, job.id);
      job.status = "complete";
      job.stage = null;
    } catch {
      if (!current(session, job)) return;
      job.status = job.controller.signal.aborted ? "cancelled" : "failed";
      job.stage = null;
      job.error = job.controller.signal.aborted
        ? "Analysis stopped or timed out. You can try again."
        : "The AI analysis could not be completed. Please try again.";
    } finally {
      if (timer) clearTimeout(timer);
      if (current(session, job)) persistJob(session, job);
    }
  })();
  return analysisStatus(session);
}
export function cancelAnalysis(session: GuestSession): AnalysisState {
  const job = restoredJob(session);
  if (!job || !current(session, job)) return analysisStatus(session);
  if (job.status === "running") {
    job.controller.abort();
    job.status = "cancelled";
    job.stage = null;
    job.error = "Analysis stopped. You can try again.";
    persistJob(session, job);
  }
  return analysisStatus(session);
}

/** Deleting a saved version also removes the matching current report. */
export function deleteAnalysisVersion(session: GuestSession, id: string) {
  deleteSavedAnalysis(session, id);
  const job = restoredJob(session);
  if (job?.report?.id === id) {
    job.controller.abort();
    store.jobs.delete(session.id);
    durableDelete("analysis", session.id);
  }
}
