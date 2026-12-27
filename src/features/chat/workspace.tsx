"use client";
import { useEffect, useState } from "react";
import { Conversation } from "./conversation";
import { useConversation } from "./chat-provider";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpRight,
  MessageCircle,
  Building2,
  FileText,
  ShieldCheck,
} from "lucide-react";
import { Brand } from "@/components/brand";
import { BusinessPanel } from "@/features/business/business-panel";
import { ReportPreview } from "@/features/report/report-preview";
import { company } from "@/content/company";
type View = "chat" | "business" | "report";
export function Workspace() {
  const [view, setView] = useState<View>("chat");
  useEffect(() => {
    const update = () => {
      if (new URL(window.location.href).searchParams.get("view") === "report")
        setView("report");
    };
    const openReport = () => setView("report");
    window.addEventListener("popstate", update);
    window.addEventListener("branvidia:open-report", openReport);
    queueMicrotask(update);
    return () => {
      window.removeEventListener("popstate", update);
      window.removeEventListener("branvidia:open-report", openReport);
    };
  }, []);
  const chat = useConversation();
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
          {(
            [
              { id: "chat", label: "Conversation", icon: MessageCircle },
              { id: "business", label: "Your business", icon: Building2 },
              { id: "report", label: "Your report", icon: FileText },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              aria-current={view === id ? "page" : undefined}
              onClick={() => setView(id)}
            >
              <Icon size={19} />
              <span>{label}</span>
              {view === id && <span className="nav-dot" />}
            </button>
          ))}
          <div className="nav-bottom">
            <ShieldCheck size={21} />
            <p>
              Your choices.
              <br />
              Your next steps.
            </p>
            <a href={company.url} target="_blank" rel="noreferrer">
              About Branvidia <ArrowUpRight size={13} />
            </a>
          </div>
        </nav>
        <main id="main" className="workspace-main">
          <div className="workspace-topline">
            <span className="sr-only" role="status">
              {view === "chat"
                ? "Conversation view"
                : view === "business"
                  ? "Your business view"
                  : "Your report view"}
            </span>
            <span>
              {view === "chat"
                ? "Conversation"
                : view === "business"
                  ? "Your business"
                  : "Your report"}
            </span>
            <span className="status-pill">
              <span />{" "}
              {view === "chat"
                ? chat.loading
                  ? "Loading…"
                  : chat.available
                    ? "Ready to chat"
                    : "AI unavailable"
                : view === "business"
                  ? chat.context.confirmed
                    ? "Details confirmed"
                    : chat.context.businessName
                      ? "Ready to review"
                      : "Waiting for your story"
                  : "Business report"}
            </span>
          </div>
          {view === "chat" ? (
            <Conversation />
          ) : view === "business" ? (
            <div className="business-main">
              <h1>Your business</h1>
              <BusinessPanel expanded />
            </div>
          ) : (
            <ReportPreview />
          )}
        </main>
        {view === "chat" && (
          <aside className="context-panel" aria-label="Business context">
            <BusinessPanel />
          </aside>
        )}
      </div>
    </div>
  );
}
