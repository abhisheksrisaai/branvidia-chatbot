"use client";
import { useEffect, useRef, useState } from "react";
import type { AnalysisHistoryResponse, AnalysisReport } from "@/contracts/analysis";
import styles from "./report.module.css";
export function ReportArchive({ refreshKey, onOpen, onDeleted }: { refreshKey: string; onOpen: (report: AnalysisReport) => void; onDeleted: (id: string) => void }) {
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const [history, setHistory] = useState<AnalysisHistoryResponse | null>(null);
  const [offset, setOffset] = useState(0);
  const [business, setBusiness] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    void fetch(`/api/analysis/history?offset=${offset}&limit=20`, { cache: "no-store", signal: controller.signal }).then(async response => {
      const data = await response.json();
      if (!response.ok) throw new Error("Saved analyses could not be loaded. Refresh to try again.");
      if (!controller.signal.aborted) { setHistory(data); setError(null); }
    }).catch(cause => { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Saved analyses could not be loaded."); });
    return () => controller.abort();
  }, [offset, refreshKey, revision]);
  async function open(id: string) {
    setBusy(id); setError(null);
    try {
      const response = await fetch(`/api/analysis/history/${encodeURIComponent(id)}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.error?.message || "This saved report is unavailable.");
      if (mounted.current) onOpen(data.report);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "This saved report is unavailable."); }
    finally { setBusy(null); }
  }
  async function remove(id: string) {
    if (!window.confirm("Delete this saved analysis? This cannot be undone.")) return;
    setBusy(id); setError(null);
    try {
      const response = await fetch(`/api/analysis/history/${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!response.ok) throw new Error("The report could not be deleted. Please try again.");
      if (mounted.current) { onDeleted(id); setOffset(0); setRevision(value => value + 1); }
    } catch (cause) { setError(cause instanceof Error ? cause.message : "The report could not be deleted."); }
    finally { setBusy(null); }
  }
  const reports = history?.reports.filter(item => !business || JSON.stringify([item.source, item.accountName, item.locationName]) === business) || [];
  return <section className={styles.archive} aria-labelledby="saved-analyses-heading">
    <details><summary><h2 id="saved-analyses-heading">Saved analyses{history ? ` (${history.total})` : ""}</h2></summary>
    <p>Your latest 50 analyses are retained in this guest conversation until inactivity expiry. They are not a permanent account archive.</p>
    {error && <p role="alert">{error}</p>}
    {!history && !error && <p role="status">Loading saved analyses…</p>}
    {!!history?.businesses.length && <>
      <label htmlFor="report-business-filter">Business dashboard</label>
      <select id="report-business-filter" value={business} onChange={event => setBusiness(event.target.value)}>
        <option value="">All businesses ({history.businesses.length})</option>
        {history.businesses.map(item => <option key={item.key} value={item.key}>{item.title} · {item.source === "demo" ? "Demo" : "Google"} · {item.reportCount} reports</option>)}
      </select>
      {business && history.businesses.find(item => item.key === business) && <button className="button outline" disabled={!!busy} onClick={() => { const latest = history.businesses.find(item => item.key === business); if (latest) void open(latest.latestReportId); }}>Open latest business report</button>}
      <ul className={styles.historyList}>{reports.map(item => <li key={item.id}>
        <div><strong>{item.title}</strong><span>{item.source === "demo" ? "Fictional demo" : "Google data"} · {new Date(item.generatedAt).toLocaleString()}</span></div>
        <div className={styles.reportActions}><button className="button outline" disabled={!!busy} onClick={() => void open(item.id)}>{busy === item.id ? "Working…" : "Open report"}</button><button className="button outline" disabled={!!busy} onClick={() => void remove(item.id)} aria-label={`Delete ${item.title} report`}>Delete</button></div>
      </li>)}</ul>
      {!reports.length && <p>No analyses for this business on this page.</p>}
      <div className={styles.reportActions}>
        <button className="button outline" disabled={offset === 0} onClick={() => setOffset(value => Math.max(0, value - 20))}>Previous reports</button>
        <button className="button outline" disabled={offset + 20 >= history.total} onClick={() => setOffset(value => value + 20)}>More reports</button>
      </div>
    </>}
    {history && !history.total && <p>Completed analyses will appear here. Select a profile and run analysis to create your first report.</p>}
    </details>
  </section>;
}
