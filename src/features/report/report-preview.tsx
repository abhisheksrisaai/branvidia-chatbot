"use client";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { FileText } from "lucide-react";
import type {
  AnalysisFinding,
  AnalysisReport,
  AnalysisSections,
} from "@/contracts/analysis";
import { reportSections } from "@/content/company";
import { useGoogleConnection } from "@/features/google/google-provider";
import { useAnalysis } from "@/features/analysis/analysis-provider";
import { optimizationScore } from "@/lib/report/score";
import styles from "./report.module.css";
const keys: (keyof AnalysisSections)[] = [
  "businessOverview",
  "profileReview",
  "customerReviewInsights",
  "photoInsights",
  "problemsIdentified",
  "optimizationSuggestions",
  "suggestedReviewResponses",
  "suggestedNextSteps",
];
const stages = ["queued", "profile", "reviews", "photos", "report"];
const stageLabels: Record<string, string> = {
  queued: "Queued",
  profile: "Reviewing profile",
  reviews: "Reading reviews",
  photos: "Inspecting photos",
  report: "Preparing report",
};
function focusTarget(id: string) {
  const target = document.getElementById(id);
  target?.focus({ preventScroll: true });
  target?.scrollIntoView({
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "instant"
      : "smooth",
    block: "start",
  });
}
function metadata(text: string) {
  const impact = /\b(high|medium|low)[ -]impact\b/i.exec(text)?.[1];
  const effort = /\b(high|medium|low)[ -]effort\b/i.exec(text)?.[1];
  const clean = text
    .replace(/\s*\((?=[^)]*(?:impact|effort))[^)]*\)/gi, "")
    .trim();
  return { impact, effort, clean };
}
function ReplyCopy({ text }: { text: string }) {
  const [status, setStatus] = useState("");
  const [fallback, setFallback] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  async function copy() {
    try {
      if (!navigator.clipboard?.writeText)
        throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(text);
      setStatus("Copied");
      setFallback(false);
    } catch {
      setFallback(true);
      setStatus("Select the reply below and copy it manually.");
    }
  }
  useEffect(() => {
    if (fallback) {
      area.current?.focus();
      area.current?.select();
    }
  }, [fallback]);
  return (
    <div className={styles.copy}>
      <button className="text-link" onClick={() => void copy()}>
        {status === "Copied" ? "Copied" : "Copy reply"}
      </button>
      <span role="status">{status}</span>
      {fallback && (
        <textarea
          ref={area}
          readOnly
          aria-label="Reply text to copy"
          value={text}
        />
      )}
    </div>
  );
}
function Findings({
  items,
  section,
  onEvidence,
  copy = false,
}: {
  items: AnalysisFinding[];
  section: string;
  onEvidence: (id: string, finding: string) => void;
  copy?: boolean;
}) {
  return items.length ? (
    <ul className={styles.findings}>
      {items.map((item, index) => {
        const id = `finding-${section}-${index}`;
        const value = metadata(item.text);
        return (
          <li id={id} tabIndex={-1} key={id}>
            <p>{value.clean}</p>
            {(value.impact || value.effort) && (
              <div className={styles.badges}>
                {value.impact && <span>{value.impact} impact</span>}
                {value.effort && <span>{value.effort} effort</span>}
              </div>
            )}
            <div
              className={styles.evidenceLinks}
              aria-label="Supporting evidence"
            >
              {item.evidence.map((evidence) => (
                <a
                  key={evidence}
                  href={`#evidence-${encodeURIComponent(evidence)}`}
                  onClick={(event) => {
                    event.preventDefault();
                    onEvidence(evidence, id);
                  }}
                >
                  {evidence === "profile"
                    ? "Profile"
                    : evidence
                        .replace("review-", "Review ")
                        .replace("photo-", "Photo ")}
                </a>
              ))}
            </div>
            {copy && <ReplyCopy text={item.text} />}
          </li>
        );
      })}
    </ul>
  ) : (
    <p className={styles.emptySection}>
      No supported finding was available for this section.
    </p>
  );
}
function photoUrl(value: string) {
  if (/^\/demo\/[A-Za-z0-9._-]+$/.test(value)) return value;
  try {
    const url = new URL(value);
    return url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.port &&
      /(^|\.)googleusercontent\.com$/.test(url.hostname)
      ? url.href
      : null;
  } catch {
    return null;
  }
}
function Report({ report }: { report: AnalysisReport }) {
  const demo = report.source === "demo";
  const score = optimizationScore(report);
  const [active, setActive] = useState<string>(keys[0]);
  const [back, setBack] = useState<Record<string, string>>({});
  const appendix = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries
          .filter((item) => item.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (entry) setActive(entry.target.id.replace("report-", ""));
      },
      { rootMargin: "-15% 0px -45% 0px", threshold: [0, 0.2, 0.5] },
    );
    keys.forEach((key) => {
      const node = document.getElementById(`report-${key}`);
      if (node) observer.observe(node);
    });
    return () => observer.disconnect();
  }, [report]);
  function evidence(id: string, finding: string) {
    setBack((value) => ({ ...value, [id]: finding }));
    if (appendix.current) appendix.current.open = true;
    requestAnimationFrame(() =>
      focusTarget(`evidence-${encodeURIComponent(id)}`),
    );
  }
  function returnLink(id: string) {
    return (
      <a
        className="text-link"
        href={`#${back[id] || "optimization-summary-heading"}`}
        onClick={(event) => {
          event.preventDefault();
          focusTarget(back[id] || "optimization-summary-heading");
        }}
      >
        Back to finding
      </a>
    );
  }
  return (
    <>
      <header className={styles.reportHeader}>
        <div>
          <span className={styles.sourceBadge}>
            {demo ? "Demo data" : "Live Google data"}
          </span>
          <h1>{report.profile.title}</h1>
          <p>
            Recommendations and review replies are drafts for you to consider.
          </p>
        </div>
        <div className={styles.coverage} aria-label="Analysis coverage">
          <strong>Evidence reviewed</strong>
          <span>{report.coverage.reviews} reviews</span>
          <span>
            {report.coverage.photosAnalyzed} of{" "}
            {report.coverage.photosAvailable}{" "}
            {demo ? "illustrations" : "photos"} inspected
          </span>
          <span>{new Date(report.generatedAt).toLocaleString()}</span>
        </div>
      </header>
      {demo && (
        <div className={styles.banner} role="note">
          <strong>Fictional demo data</strong>
          <span>
            AI analysis of a sample profile, reviews and illustrations. No
            Google profile was accessed for this report.
          </span>
        </div>
      )}
      {!demo && (
        <details className={styles.banner}>
          <summary>Evidence coverage and limitations</summary>
          <p>
            Reviews:{" "}
            {report.coverage.reviewsComplete
              ? "bounded list complete"
              : "partial or unavailable"}
            . Owner media:{" "}
            {report.coverage.mediaComplete
              ? "bounded list complete"
              : "partial or unavailable"}
            . {report.coverage.warnings?.join(" ")}
          </p>
        </details>
      )}
      <section
        className={styles.score}
        aria-labelledby="optimization-summary-heading"
      >
        <h2 id="optimization-summary-heading" tabIndex={-1}>
          Optimization summary
        </h2>
        <div className={styles.scoreLayout}>
          <div
            className={styles.scoreRing}
            role="img"
            aria-label={`${score.coverage}/100 assessed · readiness ${score.value ?? "unavailable"}/100`}
            style={{ "--score": `${score.value ?? 0}%` } as CSSProperties}
          >
            <span>
              {score.value ?? "—"}
              <small>readiness</small>
            </span>
          </div>
          <div>
            <p>
              <strong>
                {score.coverage}/100 assessed · readiness{" "}
                {score.value === null ? "unavailable" : `${score.value}/100`}
              </strong>
            </p>
            <p>{score.explanation}</p>
          </div>
        </div>
        <div className={styles.summaryColumns}>
          <section>
            <h3>Top problems</h3>
            <Findings
              items={report.sections.problemsIdentified.slice(0, 3)}
              section="top-problems"
              onEvidence={evidence}
            />
          </section>
          <section>
            <h3>Top next actions</h3>
            <Findings
              items={report.sections.suggestedNextSteps.slice(0, 3)}
              section="top-actions"
              onEvidence={evidence}
            />
          </section>
        </div>
        <details>
          <summary>How the score is calculated</summary>
          <ul>
            {score.checks.map((check) => (
              <li key={check.label}>
                {check.label}:{" "}
                {check.points === null
                  ? "Unknown"
                  : `${check.points}/${check.possible}`}{" "}
                — {check.explanation}
              </li>
            ))}
          </ul>
        </details>
      </section>
      <nav className={styles.jump} aria-label="Report sections">
        {keys.map((key, index) => (
          <a
            key={key}
            href={`#report-${key}`}
            aria-current={active === key ? "location" : undefined}
            onClick={(event: MouseEvent<HTMLAnchorElement>) => {
              event.preventDefault();
              setActive(key);
              focusTarget(`report-${key}`);
            }}
          >
            {reportSections[index]}
          </a>
        ))}
      </nav>
      <div className={styles.sections}>
        {keys.map((key, index) => (
          <section
            className={styles.section}
            id={`report-${key}`}
            tabIndex={-1}
            key={key}
          >
            <h2>{reportSections[index]}</h2>
            <Findings
              items={report.sections[key]}
              section={key}
              onEvidence={evidence}
              copy={key === "suggestedReviewResponses"}
            />
            {key === "photoInsights" && (
              <p className={styles.emptySection}>
                <strong>Owner photo checklist:</strong> Verify entrance/signage,
                useful product/service views, team and collection directions. A
                bounded sample does not establish which types are absent.
              </p>
            )}
          </section>
        ))}
      </div>
      <details ref={appendix} className={styles.sources} open={!demo}>
        <summary>
          <h2>{demo ? "Demo evidence" : "Google evidence"}</h2>
        </summary>
        <p>
          Evidence links identify the supplied material behind each finding.
          Only downloaded image pixels were inspected.
        </p>
        <article
          id="evidence-profile"
          tabIndex={-1}
          className={styles.sourceCard}
        >
          <h3>
            {demo ? "Sample business profile" : "Selected Google profile"}
          </h3>
          <p>
            {report.profile.title} ·{" "}
            {report.profile.category || "Category unavailable"}
          </p>
          <p>{report.profile.address || "Address unavailable"}</p>
          <p>{report.profile.description || "Description unavailable"}</p>
          {returnLink("profile")}
        </article>
        <h3>Reviews</h3>
        <div className={styles.reviewGrid}>
          {report.reviews.map((review) => (
            <article
              key={review.id}
              id={`evidence-${encodeURIComponent(review.id)}`}
              tabIndex={-1}
              className={styles.sourceCard}
            >
              <div className={styles.sourceMeta}>
                <strong>{review.id.replace("review-", "Review ")}</strong>
                <span>
                  {review.rating}/5 · {review.date}
                </span>
              </div>
              <p>{review.text}</p>
              {returnLink(review.id)}
            </article>
          ))}
        </div>
        <h3>{demo ? "Demo illustrations" : "Owner photos"}</h3>
        <div className={styles.photoGrid}>
          {report.photos.map((photo) => (
            <figure
              key={photo.id}
              id={`evidence-${encodeURIComponent(photo.id)}`}
              tabIndex={-1}
              className={styles.photo}
            >
              {photoUrl(photo.url) && (
                <Image
                  src={photoUrl(photo.url)!}
                  alt={photo.caption}
                  width={600}
                  height={450}
                  unoptimized
                  referrerPolicy="no-referrer"
                  onError={(event) => {
                    event.currentTarget.hidden = true;
                  }}
                />
              )}
              <figcaption>
                {photo.id.replace("photo-", "Photo ")}: {photo.caption}
                {returnLink(photo.id)}
              </figcaption>
            </figure>
          ))}
        </div>
      </details>
    </>
  );
}

export function ReportPreview({
  savedReport = null,
  onReturnToCurrent,
}: {
  savedReport?: AnalysisReport | null;
  onReturnToCurrent?: () => void;
} = {}) {
  const analysis = useAnalysis();
  const google = useGoogleConnection();
  const selected = google.status?.selectedProfile;
  const identity = JSON.stringify([
    selected?.source,
    selected?.accountName,
    selected?.name,
  ]);
  const [fallback, setFallback] = useState<{
    identity: string;
    report: AnalysisReport;
  } | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (
      !selected ||
      analysis.state.status === "running" ||
      analysis.state.report
    )
      return;
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch(
          "/api/analysis/history?offset=0&limit=20",
          { cache: "no-store", signal: controller.signal },
        );
        if (!response.ok) return;
        const history = await response.json();
        const business = history.businesses?.find(
          (item: {
            source: string;
            accountName: string;
            locationName: string;
          }) =>
            item.source === selected.source &&
            item.accountName === selected.accountName &&
            item.locationName === selected.name,
        );
        if (!business) return;
        const detail = await fetch(
          `/api/analysis/history/${encodeURIComponent(business.latestReportId)}`,
          { cache: "no-store", signal: controller.signal },
        );
        if (!detail.ok) return;
        const data = await detail.json();
        if (!controller.signal.aborted)
          setFallback({ identity, report: data.report });
      } catch {
        /* Empty state remains a valid path to Saved. */
      }
    })();
    return () => controller.abort();
  }, [identity, selected, analysis.state.status, analysis.state.report]);
  const report =
    savedReport ||
    analysis.state.report ||
    (fallback?.identity === identity ? fallback.report : null);
  async function downloadReport() {
    if (!report) return;
    setDownloading(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/analysis/pdf${report.id ? `?id=${encodeURIComponent(report.id)}` : ""}`,
        { cache: "no-store" },
      );
      if (!response.ok) {
        const body = await response.json();
        throw new Error(body?.error?.message || "Export request failed.");
      }
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = "branvidia-business-report.pdf";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Export request failed.",
      );
    } finally {
      setDownloading(false);
    }
  }
  if (report && analysis.state.status !== "running")
    return (
      <div className={`report-content ${styles.content}`}>
        {savedReport && (
          <button className="text-link" onClick={onReturnToCurrent}>
            Return to current analysis
          </button>
        )}
        {!savedReport && report !== analysis.state.report && (
          <p className={styles.availability}>
            Showing this profile’s latest saved report.{" "}
            <Link href="/workspace?view=saved">Browse Saved</Link>
          </p>
        )}
        <Report key={report.id || report.generatedAt} report={report} />
        <div className={styles.reportActions}>
          <button
            className="button primary"
            disabled={downloading}
            onClick={() => void downloadReport()}
          >
            {downloading ? "Preparing PDF…" : "Download PDF"}
          </button>
          <button className="text-link" onClick={() => window.print()}>
            Print or save as PDF
          </button>
          <Link href="/workspace?view=saved" className="text-link">
            Saved analyses
          </Link>
        </div>
        {downloading && <p role="status">Your PDF is being prepared.</p>}
        {error && (
          <div role="alert" className={styles.error}>
            <p>We couldn’t download the report. Try again shortly.</p>
            <details>
              <summary>Technical details</summary>
              {error}
            </details>
          </div>
        )}
      </div>
    );
  const running = analysis.state.status === "running";
  const currentStage = stages.indexOf(analysis.state.stage || "queued");
  return (
    <div className={`report-content ${styles.content}`}>
      <div className="empty-icon">
        <FileText size={28} />
      </div>
      <h1>
        {running
          ? "Your report is underway."
          : selected
            ? "Your profile is ready to analyze."
            : "Choose a profile to start your report."}
      </h1>
      {analysis.loading && <p role="status">Checking analysis status…</p>}
      {running ? (
        <>
          <div className={styles.progress}>
            <div>
              <strong role="status">
                {stageLabels[analysis.state.stage || "queued"] ||
                  "Preparing your report"}
              </strong>
              <p>
                {analysis.elapsedSeconds}s elapsed. You can switch views; we’ll
                let you know when it’s ready.
              </p>
            </div>
          </div>
          <ol className={styles.stageList} aria-label="Analysis progress">
            {stages.map((stage, index) => (
              <li
                key={stage}
                aria-current={index === currentStage ? "step" : undefined}
              >
                {index < currentStage ? "✓ " : `${index + 1}. `}
                {stageLabels[stage]}
              </li>
            ))}
          </ol>
          <button
            className="button outline"
            disabled={analysis.action}
            onClick={() => void analysis.cancel()}
          >
            Stop analysis
          </button>
          {analysis.action && <p>Stopping the analysis request…</p>}
          <div className={styles.skeletons} aria-hidden="true">
            {reportSections.map((section) => (
              <div key={section}>
                <strong>{section}</strong>
                <span />
                <span />
              </div>
            ))}
          </div>
        </>
      ) : (
        <p className="section-description">
          {selected
            ? "Use Analyze profile in the action bar to create a report from this profile’s available evidence."
            : "Confirm your business details and choose a Google or demo profile. You can also open an earlier report from Saved."}{" "}
          <Link href="/workspace?view=saved">Go to Saved</Link>
        </p>
      )}
      {(error || analysis.error || analysis.state.error) && (
        <div role="alert" className={styles.error}>
          <p>
            We couldn’t finish this report. Your selected profile is saved; try
            the action bar again.
          </p>
          <details>
            <summary>Technical details</summary>
            {error || analysis.error || analysis.state.error}
          </details>
        </div>
      )}
    </div>
  );
}
