"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  MessageCircle,
  Building2,
  FileText,
  Archive,
  Check,
} from "lucide-react";
import { Conversation } from "./conversation";
import { useConversation } from "./chat-provider";
import { Brand } from "@/components/brand";
import { BusinessPanel } from "@/features/business/business-panel";
import { useGoogleConnection } from "@/features/google/google-provider";
import { ReportPreview } from "@/features/report/report-preview";
import { SavedAnalysesView } from "@/features/report/report-archive";
import {
  useAnalysis,
  analysisStageLabels,
} from "@/features/analysis/analysis-provider";
import {
  currentWorkflowStep,
  workflowSteps,
} from "@/features/analysis/workflow";
import type { AnalysisReport } from "@/contracts/analysis";
type View = "chat" | "business" | "report" | "saved";
export function Workspace() {
  const [view, setView] = useState<View>("chat");
  const chat = useConversation(),
    google = useGoogleConnection(),
    analysis = useAnalysis();
  const identity = JSON.stringify([
    chat.context.version,
    google.status?.connection,
    google.status?.selectedProfile,
  ]);
  const [saved, setSaved] = useState<{
    report: AnalysisReport;
    identity: string;
  } | null>(null);
  function navigate(next: View) {
    setView(next);
    const url = new URL(window.location.href);
    url.searchParams.set("view", next);
    window.history.replaceState(null, "", url);
  }
  useEffect(() => {
    const update = () => {
      const next = new URL(window.location.href).searchParams.get("view");
      setView(
        next === "business" || next === "report" || next === "saved"
          ? next
          : "chat",
      );
    };
    const report = () => setView("report");
    window.addEventListener("popstate", update);
    window.addEventListener("branvidia:open-report", report);
    queueMicrotask(update);
    return () => {
      window.removeEventListener("popstate", update);
      window.removeEventListener("branvidia:open-report", report);
    };
  }, []);
  useEffect(() => {
    const viewport = window.visualViewport;
    const update = () =>
      document.documentElement.style.setProperty(
        "--visual-viewport-height",
        `${viewport?.height || window.innerHeight}px`,
      );
    update();
    viewport?.addEventListener("resize", update);
    return () => viewport?.removeEventListener("resize", update);
  }, []);
  useEffect(() => {
    const bar = document.querySelector(".primary-action-bar");
    if (!bar) return;
    const observer = new ResizeObserver(() =>
      document.documentElement.style.setProperty(
        "--workspace-action-height",
        `${bar.getBoundingClientRect().height}px`,
      ),
    );
    observer.observe(bar);
    return () => observer.disconnect();
  }, []);
  const step = currentWorkflowStep(chat.context, google.status, analysis.state);
  const ready = analysis.state.status === "complete" && !!analysis.state.report,
    running = analysis.state.status === "running";
  const disabled =
    chat.loading ||
    google.loading ||
    analysis.loading ||
    chat.busy ||
    analysis.action ||
    running;
  const reason = chat.busy
    ? "Stop the current reply to continue."
    : chat.loading || google.loading || analysis.loading
      ? "Loading your saved progress…"
      : analysis.action
        ? "Saving your request…"
        : running
          ? "Analysis is running. Keep chatting or stop it in Your report."
          : !chat.context.confirmed
            ? "Review all five fields and confirm them before connecting a profile."
            : !google.status?.selectedProfile
              ? "Connecting is optional. Choose a real profile or the labelled demo."
              : "Your next step follows the selected profile.";
  const label = !chat.context.confirmed
    ? "Review & confirm details"
    : !google.status?.selectedProfile
      ? "Connect Google or explore demo"
      : running
        ? analysisStageLabels[analysis.state.stage || "queued"]
        : ready
          ? "View report"
          : "Analyze profile";
  async function primary() {
    if (disabled) return;
    if (!chat.context.confirmed)
      window.dispatchEvent(new Event("branvidia:review-business"));
    else if (!google.status?.selectedProfile)
      window.dispatchEvent(new Event("branvidia:connect-google"));
    else if (ready) {
      setSaved(null);
      navigate("report");
    } else {
      setSaved(null);
      navigate("report");
      await analysis.start();
    }
  }
  const tabs = [
    { id: "chat", label: "Conversation", icon: MessageCircle },
    { id: "business", label: "Your business", icon: Building2 },
    { id: "report", label: "Your report", icon: FileText },
    { id: "saved", label: "Saved", icon: Archive },
  ] as const;
  return (
    <div className="workspace-shell">
      <header className="workspace-header">
        <Brand />
        <span className="workspace-label">BUSINESS DISCOVERY</span>
        <Link href="/" className="back-link">
          <ArrowLeft size={16} />
          <span>Back to website</span>
        </Link>
      </header>
      <div className="workspace-layout">
        <nav className="workspace-nav" aria-label="Workspace views">
          <div className="nav-caption">YOUR WORKSPACE</div>
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              aria-current={view === id ? "page" : undefined}
              onClick={() => navigate(id)}
            >
              <Icon size={19} />
              <span>{label}</span>
              {id === "report" && ready ? (
                <span className="report-ready-badge" aria-label="Report ready">
                  Ready
                </span>
              ) : view === id ? (
                <span className="nav-dot" />
              ) : null}
            </button>
          ))}
        </nav>
        <main id="main" className="workspace-main">
          <div className="workspace-topline">
            <span role="status">
              {tabs.find((tab) => tab.id === view)?.label}
            </span>
            {(view === "chat" || view === "business") && google.status?.selectedProfile?.source === "demo" && (
              <span className="status-pill">Demo data</span>
            )}
          </div>
          <nav
            className="workflow-stepper"
            aria-label="Business analysis progress"
          >
            <ol>
              {workflowSteps.map((name, index) => (
                <li
                  key={name}
                  aria-current={index === step ? "step" : undefined}
                  className={
                    index < step
                      ? "completed"
                      : index === step
                        ? "current"
                        : "future"
                  }
                >
                  <span aria-hidden="true">
                    {index < step ? <Check size={13} /> : index + 1}
                  </span>
                  <span>{name}</span>
                </li>
              ))}
            </ol>
          </nav>
          <div className="primary-action-bar" aria-label="Next step">
            <span className="sr-only" role="status">
              {running ? label : ready ? "Report ready" : ""}
            </span>
            <div>
              <strong>
                {running
                  ? `${label} · ${analysis.elapsedSeconds}s`
                  : "Your next step"}
              </strong>
              <p id="primary-action-reason">{reason}</p>
            </div>
            <button
              className="button primary"
              disabled={disabled}
              aria-describedby="primary-action-reason"
              onClick={() => void primary()}
            >
              {label}
            </button>
          </div>
          {analysis.error && (
            <p className="form-error" role="alert">
              {analysis.error}
            </p>
          )}
          {view === "chat" ? (
            <Conversation />
          ) : view === "business" ? (
            <div className="business-main">
              <h1>Your business</h1>
              <BusinessPanel expanded />
            </div>
          ) : view === "saved" ? (
            <SavedAnalysesView
              onOpen={(report) => {
                setSaved({ report, identity });
                navigate("report");
              }}
            />
          ) : (
            <ReportPreview
              savedReport={saved?.identity === identity ? saved.report : null}
              onReturnToCurrent={() => setSaved(null)}
            />
          )}
        </main>
      </div>
    </div>
  );
}
