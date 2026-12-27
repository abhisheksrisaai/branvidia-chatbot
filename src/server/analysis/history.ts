import { ChatError, type GuestSession } from "@/server/chat/store";
import {
  durableGet,
  durablePut,
  durableDelete,
} from "@/server/storage/durable";
import type {
  AnalysisReport,
  AnalysisHistoryResponse,
  AnalysisHistoryItem,
  AnalysisBusinessSummary,
} from "@/contracts/analysis";

const NAMESPACE = "analysis-history";
export const HISTORY_LIMIT = 50;
type SavedHistory = { reports: AnalysisReport[] };
function assertOwner(session: GuestSession) {
  if (session.expiresAt <= Date.now())
    throw new ChatError(
      "SESSION_EXPIRED",
      "This conversation has expired. Refresh the page to start again.",
      401,
    );
}
function read(session: GuestSession): SavedHistory {
  assertOwner(session);
  const history = durableGet<SavedHistory>(NAMESPACE, session.id) ?? {
    reports: [],
  };
  // An active guest's saved snapshots share its existing bounded inactivity expiry.
  if (history.reports.length)
    durablePut(NAMESPACE, session.id, history, session.expiresAt);
  return history;
}
function write(session: GuestSession, history: SavedHistory) {
  if (history.reports.length)
    durablePut(NAMESPACE, session.id, history, session.expiresAt);
  else durableDelete(NAMESPACE, session.id);
}
function validId(id: string) {
  if (
    !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id)
  )
    throw new ChatError("INVALID_REQUEST", "Choose a valid saved report.", 400);
}
export function saveAnalysisSnapshot(
  session: GuestSession,
  report: AnalysisReport,
  id: string,
): AnalysisReport {
  validId(id);
  const history = read(session);
  const existing = history.reports.find((item) => item.id === id);
  // Retries cannot silently rewrite an already completed report version.
  if (existing) return structuredClone(existing);
  const snapshot = structuredClone({ ...report, id });
  history.reports.unshift(snapshot);
  history.reports = history.reports.slice(0, HISTORY_LIMIT);
  write(session, history);
  return structuredClone(snapshot);
}
export function getSavedAnalysis(
  session: GuestSession,
  id: string,
): AnalysisReport {
  validId(id);
  const report = read(session).reports.find((item) => item.id === id);
  if (!report)
    throw new ChatError(
      "REPORT_NOT_FOUND",
      "This saved report is unavailable or has expired.",
      404,
    );
  return structuredClone(report);
}
export function listSavedAnalyses(
  session: GuestSession,
  offset = 0,
  limit = 20,
): AnalysisHistoryResponse {
  if (
    !Number.isSafeInteger(offset) ||
    offset < 0 ||
    offset > HISTORY_LIMIT ||
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    limit > 20
  )
    throw new ChatError("INVALID_REQUEST", "Choose a valid report page.", 400);
  const saved = read(session).reports;
  const items: AnalysisHistoryItem[] = saved.map((report) => ({
    id: report.id!,
    source: report.source,
    title: report.profile.title,
    accountName: report.profile.accountName,
    locationName: report.profile.name,
    generatedAt: report.generatedAt,
  }));
  const grouped = new Map<string, AnalysisBusinessSummary>();
  for (const item of items) {
    const key = JSON.stringify([
      item.source,
      item.accountName,
      item.locationName,
    ]);
    const business = grouped.get(key);
    if (business) business.reportCount++;
    else
      grouped.set(key, {
        key,
        source: item.source,
        title: item.title,
        accountName: item.accountName,
        locationName: item.locationName,
        reportCount: 1,
        latestGeneratedAt: item.generatedAt,
        latestReportId: item.id,
      });
  }
  return {
    reports: items.slice(offset, offset + limit),
    businesses: [...grouped.values()],
    total: items.length,
    offset,
    limit,
  };
}
export function deleteSavedAnalysis(session: GuestSession, id: string) {
  validId(id);
  const history = read(session);
  if (!history.reports.some((report) => report.id === id))
    throw new ChatError(
      "REPORT_NOT_FOUND",
      "This saved report is unavailable or has expired.",
      404,
    );
  history.reports = history.reports.filter((report) => report.id !== id);
  write(session, history);
}
export function clearGoogleAnalysisHistory(session: GuestSession) {
  const history = read(session);
  history.reports = history.reports.filter(
    (report) => report.source !== "google",
  );
  write(session, history);
}
