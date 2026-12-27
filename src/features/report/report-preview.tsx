"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import Image from "next/image";
import { ArrowUpRight, FileText, Printer, Sparkles } from "lucide-react";
import type {
  AnalysisFinding,
  AnalysisReport,
  AnalysisSections,
  AnalysisState,
} from "@/contracts/analysis";
import { reportSections } from "@/content/company";
import { useConversation } from "@/features/chat/chat-provider";
import { useGoogleConnection } from "@/features/google/google-provider";
import styles from "./report.module.css";
import { ReportArchive } from "./report-archive";
import { optimizationScore } from "@/lib/report/score";

const sectionKeys: (keyof AnalysisSections)[] = [
  "businessOverview",
  "profileReview",
  "customerReviewInsights",
  "photoInsights",
  "problemsIdentified",
  "optimizationSuggestions",
  "suggestedReviewResponses",
  "suggestedNextSteps",
];
const stageText: Record<NonNullable<AnalysisState["stage"]>, string> = {
  reviews: "Reading available reviews",
  photos: "Reviewing reviews and available images",
  report: "Preparing your report",
};
const idle: AnalysisState = { status: "idle", stage: null, report: null };

async function analysisRequest(
  path = "",
  method: "GET" | "POST" = "GET",
): Promise<AnalysisState> {
  const response = await fetch(`/api/analysis${path}`, {
    method,
    cache: "no-store",
    ...(method === "POST"
      ? { headers: { "Content-Type": "application/json" }, body: "{}" }
      : {}),
    signal: AbortSignal.timeout(15000),
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok)
    throw new Error(
      typeof payload?.error?.message === "string"
        ? payload.error.message
        : "The analysis is unavailable. Please try again.",
    );
  return payload as AnalysisState;
}

function EvidenceLinks({ evidence }: { evidence: string[] }) {
  if (!evidence.length)
    return (
      <span className={styles.unlinked}>No source reference provided</span>
    );
  return (
    <div className={styles.evidenceLinks} aria-label="Supporting evidence">
      {evidence.map((id) => (
        <a key={id} href={`#evidence-${encodeURIComponent(id)}`}>
          {id === "profile" ? "Profile" : id.replace("-", " ")}
        </a>
      ))}
    </div>
  );
}

function Findings({ items }: { items: AnalysisFinding[] }) {
  if (!items.length)
    return (
      <p className={styles.emptySection}>
        No supported finding was available for this section.
      </p>
    );
  return (
    <ul className={styles.findings}>
      {items.map((item, index) => (
        <li key={index}>
          <p>{item.text}</p>
          <EvidenceLinks evidence={item.evidence} />
        </li>
      ))}
    </ul>
  );
}

function displayPhotoUrl(value: string): string | null {
  if (/^\/demo\/[A-Za-z0-9._-]+$/.test(value)) return value;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.port && /(^|\.)googleusercontent\.com$/.test(url.hostname) ? url.href : null;
  } catch { return null; }
}

function Report({ report }: { report: AnalysisReport }) {
  const demo = report.source === "demo";
  const score = optimizationScore(report);
  return (
    <>
      <div className={styles.banner} role="note">
        <strong>{demo ? "Fictional demo data" : "Authorized Google data"}</strong>
        <span>
          {demo ? "AI analysis of a sample profile, reviews and illustrations. No Google profile was accessed for this report." : "AI analysis of your selected Google profile and the available bounded review/photo sample. Recommendations and replies are drafts."}
        </span>
      </div>
      <div className={styles.reportHeader}>
        <div>
          <p className={styles.kicker}>YOUR BUSINESS REPORT</p>
          <h1>{report.profile.title}</h1>
          <p>
            Review the opportunities suggested from this {demo ? "fictional sample" : "Google data sample"}.
            Recommendations are drafts for you to consider.
          </p>
        </div>
        <div className={styles.coverage} aria-label="Analysis coverage">
          <strong>Sample reviewed</strong>
          <span>{report.coverage.reviews} reviews</span>
          <span>
            {report.coverage.photosAnalyzed} of{" "}
            {report.coverage.photosAvailable} {demo ? "illustrations" : "photos"} analyzed
          </span>
          <span>Generated {new Date(report.generatedAt).toLocaleString()}</span>
        </div>
      </div>
      {!demo && <div className={styles.banner} role="note"><strong>Evidence coverage</strong><span>Reviews: {report.coverage.reviewsComplete ? "available bounded list complete" : "partial or unavailable"}; owner media: {report.coverage.mediaComplete ? "available bounded list complete" : "partial or unavailable"}. {report.coverage.warnings?.join(" ")}</span></div>}
      <section className={styles.score} aria-labelledby="optimization-summary-heading">
        <h2 id="optimization-summary-heading">Optimization summary</h2>
        <p><strong>Profile readiness score: {score.value === null ? "Unavailable" : `${score.value}/100`}</strong> · Assessed weight {score.coverage}/100</p>
        <p>{score.explanation}</p>
        <Findings items={[...report.sections.profileReview.slice(0, 1), ...report.sections.optimizationSuggestions.slice(0, 1)]} />
        <details><summary>How the score is calculated</summary><ul>{score.checks.map(check => <li key={check.label}><strong>{check.label}: {check.points === null ? "Unknown" : `${check.points}/${check.possible}`}</strong> — {check.explanation}</li>)}</ul></details>
      </section>
      <nav className={styles.jump} aria-label="Report sections">
        {sectionKeys.map((key, index) => (
          <a key={key} href={`#report-${key}`}>
            {reportSections[index]}
          </a>
        ))}
      </nav>
      <div className={styles.sections}>
        {sectionKeys.map((key, index) => (
          <section className={styles.section} key={key} id={`report-${key}`}>
            <h2>{reportSections[index]}</h2>
            <Findings items={report.sections[key]} />
            {key === "photoInsights" && <p className={styles.emptySection}><strong>Owner photo checklist:</strong> Verify clear entrance/signage, relevant products or services, team and collection/access directions where appropriate. Consider a current, well-lit image for each useful type. This sample cannot establish which types are absent across the whole listing.</p>}
          </section>
        ))}
      </div>
      <section className={styles.sources} aria-labelledby="source-heading">
        <p className={styles.kicker}>WHAT THE AI USED</p>
        <h2 id="source-heading">{demo ? "Demo evidence" : "Google evidence"}</h2>
        <p>
          {demo ? "These records and illustrations are fictional." : "These records came from the selected authorized profile. Only downloaded image pixels were inspected."} Evidence links identify the sample material behind each finding.
        </p>
        <article className={styles.sourceCard} id="evidence-profile">
          <h3>{demo ? "Sample business profile" : "Selected Google profile"}</h3>
          <p>
            {report.profile.title}
            {report.profile.category ? ` · ${report.profile.category}` : ""}
          </p>
          <p>{report.profile.address || "Address not provided"}</p>
          <p>{report.profile.description || "Description not provided"}</p>
        </article>
        <h3>Sample reviews</h3>
        <div className={styles.reviewGrid}>
          {report.reviews.map((review) => (
            <article
              id={`evidence-${encodeURIComponent(review.id)}`}
              className={styles.sourceCard}
              key={review.id}
            >
              <div className={styles.sourceMeta}>
                <strong>{review.id}</strong>
                <span>
                  {review.rating} of 5 · {review.date}
                </span>
              </div>
              <p>{review.text}</p>
            </article>
          ))}
        </div>
        <h3>{demo ? "Demo illustrations" : "Sample owner photos"}</h3>
        <div className={styles.photoGrid}>
          {report.photos.map((photo) => (
            <figure
              id={`evidence-${encodeURIComponent(photo.id)}`}
              className={styles.photo}
              key={photo.id}
            >
              {displayPhotoUrl(photo.url) && (
                <Image
                  src={displayPhotoUrl(photo.url)!}
                  alt={photo.caption}
                  width={600}
                  height={450}
                  unoptimized
                  referrerPolicy="no-referrer"
                  onError={event => { event.currentTarget.hidden = true; }}
                />
              )}
              <figcaption>
                <strong>{photo.id}</strong> · {photo.caption}{" "}
                <span>{demo ? "Fictional illustration" : "Google owner media"}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>
    </>
  );
}

export function ReportPreview() {
  const google = useGoogleConnection();
  const chat = useConversation();
  const [state, setState] = useState<AnalysisState>(idle);
  const [loading, setLoading] = useState(true);
  const [action, setAction] = useState(false);
  const [archived, setArchived] = useState<AnalysisReport | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const serial = useRef(0);
  const selected = google.status?.selectedProfile;
  const identity = JSON.stringify([
    chat.context.version,
    google.status?.connection ?? "none",
    selected?.accountName ?? null,
    selected?.name ?? null,
    selected?.retrievedAt ?? null,
  ]);
  const currentIdentity = useRef(identity);
  useLayoutEffect(() => {
    currentIdentity.current = identity;
  }, [identity]);
  const eligible =
    chat.context.confirmed &&
    !chat.busy &&
    ["demo", "connected"].includes(google.status?.connection || "") &&
    !!google.status?.selectedProfile;

  const refresh = useCallback(async (expectedIdentity: string) => {
    const number = ++serial.current;
    try {
      const result = await analysisRequest();
      if (
        number === serial.current &&
        currentIdentity.current === expectedIdentity
      ) {
        setState(result);
        setError(null);
      }
    } catch (cause) {
      if (
        number === serial.current &&
        currentIdentity.current === expectedIdentity
      )
        setError(
          cause instanceof Error
            ? cause.message
            : "The analysis is unavailable. Please try again.",
        );
    } finally {
      if (
        number === serial.current &&
        currentIdentity.current === expectedIdentity
      )
        setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const counter = serial;
    queueMicrotask(() => {
      if (!cancelled) {
        setState(idle);
        setArchived(null);
        setLoading(true);
        void refresh(identity);
      }
    });
    return () => {
      cancelled = true;
      ++counter.current;
    };
  }, [identity, refresh]);
  useEffect(() => {
    if (state.status !== "running" || action) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      await refresh(identity);
      if (!stopped) timer = setTimeout(poll, 3000);
    };
    timer = setTimeout(poll, 3000);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [state.status, identity, refresh, action]);

  async function mutate(path: "/start" | "/cancel") {
    if (action) return;
    const expectedIdentity = identity;
    ++serial.current;
    setAction(true);
    setError(null);
    try {
      const result = await analysisRequest(path, "POST");
      if (currentIdentity.current === expectedIdentity) setState(result);
    } catch (cause) {
      if (currentIdentity.current === expectedIdentity)
        setError(
          cause instanceof Error
            ? cause.message
            : "The analysis is unavailable. Please try again.",
        );
    } finally {
      setAction(false);
    }
  }

  const currentReport =
    state.status === "complete" &&
    eligible &&
    state.report?.profile.name === selected?.name &&
    state.report?.profile.accountName === selected?.accountName &&
    state.report?.profile.retrievedAt === selected?.retrievedAt
      ? state.report
      : null;
  const report = archived || currentReport;
  const archive = <ReportArchive key={identity} refreshKey={state.report?.generatedAt || identity} onOpen={setArchived} onDeleted={id => { if (archived?.id === id) setArchived(null); if (state.report?.id === id) setState(idle); }} />;
  async function downloadReport() {
    if (!report) return;
    setDownloading(true); setError(null);
    try {
      const response = await fetch(`/api/analysis/pdf${report.id ? `?id=${encodeURIComponent(report.id)}` : ""}`, { cache: "no-store" });
      if (!response.ok) { const value = await response.json(); throw new Error(value?.error?.message || "PDF download failed. Please try again."); }
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a"); link.href = url; link.download = "branvidia-business-report.pdf"; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "PDF download failed."); }
    finally { setDownloading(false); }
  }
  if (report)
    return (
      <div className={`report-content ${styles.content}`}>
        {archive}
        {archived && <button className="button outline" onClick={() => setArchived(null)}>Return to current analysis</button>}
        <Report report={report} />
        <div className={styles.reportActions}>
          <button className="button primary" disabled={downloading} onClick={() => void downloadReport()}>{downloading ? "Preparing PDF…" : "Download PDF"}</button>
          <button className="button outline" onClick={() => window.print()}>
            <Printer size={16} aria-hidden="true" /> Print or save as PDF
          </button>
          <button
            className="button outline"
            disabled={action || chat.busy || !eligible || !!archived}
            onClick={() => void mutate("/start")}
          >
            <Sparkles size={16} aria-hidden="true" /> Run analysis again
          </button>
        </div>
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
      </div>
    );

  return (
    <div className={`report-content ${styles.content}`}>
      {archive}
      <div className="empty-icon">
        <FileText size={28} />
      </div>
      <p className="eyebrow">YOUR NEXT CHAPTER, IN ONE PLACE</p>
      <h1>
        {state.status === "running"
          ? selected?.source === "demo" ? "Your demo report is underway." : "Your report is underway."
          : "Your report starts with your story."}
      </h1>
      <p className="section-description">
        {eligible
          ? selected?.source === "demo" ? "Analyze the selected fictional demo profile, sample reviews and illustrations to see an AI-generated report." : "Analyze the selected authorized Google profile and available reviews/photos. A bounded sample is sent to the configured AI provider for draft recommendations."
          : "No analysis has been run. Select a Google or demo Business Profile in Your business to prepare a report."}
      </p>
      {eligible && selected?.source === "demo" && (
        <div className={styles.banner} role="note">
          <strong>Fictional demo data</strong>
          <span>
            No real Google profile, reviews or customer photos are used.
          </span>
        </div>
      )}
      {loading && <p role="status">Checking analysis status…</p>}
      {state.status === "running" && (
        <div className={styles.progress} role="status">
          <span className={styles.spinner} aria-hidden="true" />
          <div>
            <strong>
              {state.stage ? stageText[state.stage] : "Starting analysis"}
            </strong>
            <p>
              Analysis can take a little time. You can keep this page open or
              return later in this conversation.
            </p>
          </div>
        </div>
      )}
      {(error || state.error) && (
        <p role="alert" className={styles.error}>
          {error || state.error}
        </p>
      )}
      {state.status === "cancelled" && (
        <p role="status">
          Analysis stopped. You can start it again when you’re ready.
        </p>
      )}
      {eligible &&
        !loading &&
        (state.status === "running" ? (
          <button
            className="button outline"
            disabled={action}
            onClick={() => void mutate("/cancel")}
          >
            Stop analysis
          </button>
        ) : (
          <button
            className="button primary"
            disabled={action || chat.busy}
            onClick={() => void mutate("/start")}
          >
            <Sparkles size={16} aria-hidden="true" />
            {action
              ? "Starting…"
              : state.status === "failed"
                ? "Try analysis again"
                : selected?.source === "demo" ? "Analyze demo profile" : "Analyze Google profile"}
          </button>
        ))}
      <div className="report-sections">
        {reportSections.map((section, index) => (
          <div key={section}>
            <span>{String(index + 1).padStart(2, "0")}</span>
            <h2>{section}</h2>
            <ArrowUpRight size={17} aria-hidden="true" />
          </div>
        ))}
      </div>
      <p className="privacy-line">Completed reports are saved in this guest conversation. Download or delete them from Saved analyses.</p>
    </div>
  );
}
