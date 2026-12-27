"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type {
  AnalysisHistoryResponse,
  AnalysisReport,
} from "@/contracts/analysis";
import { optimizationScore } from "@/lib/report/score";
import styles from "./report.module.css";
export function SavedAnalysesView({
  onOpen,
}: {
  onOpen?: (report: AnalysisReport) => void;
}) {
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const [history, setHistory] = useState<AnalysisHistoryResponse | null>(null);
  const [offset, setOffset] = useState(0);
  const [business, setBusiness] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [snapshots, setSnapshots] = useState<Record<string, AnalysisReport>>(
    {},
  );
  useEffect(() => {
    const controller = new AbortController();
    void fetch(`/api/analysis/history?offset=${offset}&limit=20`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok)
          throw new Error("Saved analyses could not be loaded.");
        const data: AnalysisHistoryResponse = await response.json();
        if (!controller.signal.aborted) {
          setHistory(data);
          setError(null);
        }
        const queue = data.businesses.map((item) => item.latestReportId);
        const worker = async () => {
          while (queue.length && !controller.signal.aborted) {
            const id = queue.shift()!;
            try {
              const detail = await fetch(
                `/api/analysis/history/${encodeURIComponent(id)}`,
                { cache: "no-store", signal: controller.signal },
              );
              if (detail.ok) {
                const value = await detail.json();
                if (!controller.signal.aborted)
                  setSnapshots((previous) => ({
                    ...previous,
                    [id]: value.report,
                  }));
              }
            } catch {
              /* Individual score unavailable; report remains openable. */
            }
          }
        };
        await Promise.all(
          Array.from({ length: Math.min(4, queue.length) }, worker),
        );
      })
      .catch((cause) => {
        if (!controller.signal.aborted)
          setError(
            cause instanceof Error
              ? cause.message
              : "Saved analyses could not be loaded.",
          );
      });
    return () => controller.abort();
  }, [offset, revision]);
  async function open(id: string) {
    setBusy(id);
    setError(null);
    try {
      const response = await fetch(
        `/api/analysis/history/${encodeURIComponent(id)}`,
        { cache: "no-store" },
      );
      const data = await response.json();
      if (!response.ok)
        throw new Error(
          data?.error?.message || "This saved report is unavailable.",
        );
      if (mounted.current) onOpen?.(data.report);
    } catch (cause) {
      if (mounted.current)
        setError(
          cause instanceof Error
            ? cause.message
            : "This saved report is unavailable.",
        );
    } finally {
      if (mounted.current) setBusy(null);
    }
  }
  async function remove(id: string) {
    if (!window.confirm("Delete this saved analysis? This cannot be undone."))
      return;
    setBusy(id);
    setError(null);
    try {
      const response = await fetch(
        `/api/analysis/history/${encodeURIComponent(id)}`,
        { method: "DELETE" },
      );
      if (!response.ok) throw new Error("The report could not be deleted.");
      if (mounted.current) {
        setOffset(0);
        setRevision((value) => value + 1);
      }
    } catch (cause) {
      if (mounted.current)
        setError(
          cause instanceof Error
            ? cause.message
            : "The report could not be deleted.",
        );
    } finally {
      if (mounted.current) setBusy(null);
    }
  }
  const groups =
    history?.businesses.filter((item) => !business || item.key === business) ||
    [];
  return (
    <div className={`report-content ${styles.content}`}>
      <h1>Saved analyses</h1>
      <p className="section-description">
        Your latest 50 reports stay in this guest conversation until inactivity
        expiry. Choose a business to compare its saved versions.
      </p>
      {error && (
        <div role="alert" className={styles.error}>
          <p>We couldn’t load this saved report. Try again shortly.</p>
          <details>
            <summary>Technical details</summary>
            {error}
          </details>
        </div>
      )}
      {!history && !error && <p role="status">Loading saved analyses…</p>}
      {!!history?.businesses.length && (
        <>
          <label htmlFor="report-business-filter">Filter by business</label>
          <select
            id="report-business-filter"
            className={styles.businessFilter}
            value={business}
            onChange={(event) => {
              setBusiness(event.target.value);
              setOffset(0);
            }}
          >
            <option value="">
              All businesses ({history.businesses.length})
            </option>
            {history.businesses.map((item) => (
              <option key={item.key} value={item.key}>
                {item.title}
              </option>
            ))}
          </select>
          <div className={styles.businessGrid} role="region" aria-label="Business dashboard">
            {groups.map((item) => {
              const snapshot = snapshots[item.latestReportId];
              const score = snapshot ? optimizationScore(snapshot) : null;
              const reports = history.reports.filter(
                (report) =>
                  JSON.stringify([
                    report.source,
                    report.accountName,
                    report.locationName,
                  ]) === item.key,
              );
              return (
                <article key={item.key} className={styles.businessCard}>
                  <span className={styles.sourceBadge}>
                    {item.source === "demo" ? "Demo data" : "Live Google data"}
                  </span>
                  <h2>{item.title}</h2>
                  <p>
                    {item.reportCount}{" "}
                    {item.reportCount === 1 ? "report" : "reports"} · Latest{" "}
                    {new Date(item.latestGeneratedAt).toLocaleString()}
                  </p>
                  <p className={styles.scoreBadge}>
                    {score
                      ? `${score.coverage}/100 assessed · readiness ${score.value ?? "unavailable"}/100`
                      : "Score loading or unavailable"}
                  </p>
                  <button
                    className="button outline"
                    disabled={!!busy}
                    onClick={() => void open(item.latestReportId)}
                  >
                    Open report
                  </button>
                  {busy && (
                    <p role="status">Opening or updating a saved report…</p>
                  )}
                  <details>
                    <summary>Report versions ({item.reportCount})</summary>
                    <ul className={styles.historyList}>
                      {reports.map((report) => (
                        <li key={report.id}>
                          <span>
                            {new Date(report.generatedAt).toLocaleString()}
                          </span>
                          <div className={styles.reportActions}>
                            <button
                              className="text-link"
                              disabled={!!busy}
                              onClick={() => void open(report.id)}
                            >
                              Open version
                            </button>
                            <button
                              className="text-link"
                              disabled={!!busy}
                              aria-label={`Delete ${report.title} report`}
                              onClick={() => void remove(report.id)}
                            >
                              Delete
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                    {!reports.length && (
                      <p>
                        This business’s versions are on another page; its latest
                        report is available above.
                      </p>
                    )}
                  </details>
                </article>
              );
            })}
          </div>
          <div className={styles.reportActions}>
            <button
              className="button outline"
              disabled={offset === 0 || !!busy}
              onClick={() => setOffset((value) => Math.max(0, value - 20))}
            >
              Previous reports
            </button>
            <button
              className="button outline"
              disabled={offset + 20 >= history.total || !!busy}
              onClick={() => setOffset((value) => value + 20)}
            >
              More reports
            </button>
          </div>
          <p className={styles.availability}>
            {offset === 0
              ? "This is the first page."
              : `Showing reports from ${offset + 1}.`}{" "}
            {offset + 20 >= history.total
              ? "No more reports on the next page."
              : "More saved versions are available."}
          </p>
        </>
      )}
      {history && !history.total && (
        <p>
          No reports saved yet. Choose a profile and run analysis, then return
          here. <Link href="/workspace?view=business">Choose a profile</Link>
        </p>
      )}
    </div>
  );
}
