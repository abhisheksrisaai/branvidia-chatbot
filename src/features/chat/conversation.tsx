"use client";
import { useEffect, useRef, useId, useState } from "react";
import {
  ArrowUp,
  ArrowUpRight,
  Sparkles,
  Square,
  RotateCcw,
} from "lucide-react";
import { useConversation } from "./chat-provider";
import { starters } from "@/content/company";
import { interfaceLimits } from "@/config/features";
import { MessageContent } from "./message-content";
import { useAnalysis } from "@/features/analysis/analysis-provider";
import styles from "./intake.module.css";
import { VoiceAgent } from "@/features/voice/voice-agent";
export function Conversation({ compact = false }: { compact?: boolean }) {
  const chat = useConversation();
  const analysis = useAnalysis();
  const input = useRef<HTMLTextAreaElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const id = useId();
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [confirmationError, setConfirmationError] = useState("");
  const fieldLabels = [
    ["businessName", "Business name"], ["category", "Business category"],
    ["offer", "Products or services"], ["audience", "Target customers"], ["goals", "Goals"],
  ] as const;
  const hasDetails = fieldLabels.some(([key]) => chat.context[key].trim());
  const completeDetails = fieldLabels.every(([key]) => chat.context[key].trim());
  const lastAssistant = chat.messages.findLast(message => message.role === "assistant")?.text || "";
  const asksBusinessType = !chat.context.category && /(?:what|which)\s+(?:kind|type|category).*business|business\s+(?:type|category)|what\s+(?:kind|type)\s+of\s+(?:work|services)/i.test(lastAssistant);
  async function confirmDetails() {
    if (!completeDetails || chat.busy || confirming) return;
    setConfirming(true); setConfirmationError("");
    try { await chat.saveContext({ ...chat.context }); }
    catch (cause) { setConfirmationError(cause instanceof Error ? cause.message : "Your details could not be confirmed. Please try again."); }
    finally { setConfirming(false); }
  }
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest", behavior: "instant" });
  }, [chat.messages, chat.busy]);
  return (
    <div className={`chat-content ${compact ? "compact-conversation" : ""}`}>
      {chat.messages.length === 0 ? (
        <div className="chat-welcome">
          <div className="assistant-emblem">
            <Sparkles size={31} />
          </div>
          <p className="eyebrow">YOUR BUSINESS. YOUR NEXT STEP.</p>
          <h1>
            Let’s bring your
            <br />
            next step into focus.
          </h1>
          <p>
            Tell me about your business or ask about Branvidia. We’ll explore
            what you need, one conversation at a time.
          </p>
          <div className="starter-list">
            {starters.map((starter) => (
              <button
                key={starter}
                disabled={!chat.available || chat.loading || chat.busy || voiceBusy}
                onClick={() => {
                  void chat.send(starter);
                }}
              >
                {starter}
                <ArrowUpRight size={17} />
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div
          className="message-list"
          aria-label="Conversation messages"
          role="region"
          tabIndex={0}
        >
          {chat.messages.map((message) => (
            <article
              key={message.id}
              className={`chat-message ${message.role}`}
              aria-label={
                message.role === "user"
                  ? "Your message"
                  : "Branvidia assistant message"
              }
            >
              <span className="message-author">
                {message.role === "user" ? "You" : "Branvidia assistant · AI"}
              </span>
              {message.role === "assistant" ? <MessageContent text={message.text || "Thinking…"} /> : <p>{message.text}</p>}
              {message.interrupted && (
                <span className="message-author">Response interrupted</span>
              )}
            </article>
          ))}
          <div ref={end} />
        </div>
      )}
      {hasDetails && (
        <section className={styles.details} aria-labelledby={`${id}-understood`}>
          <h2 id={`${id}-understood`}>What we’ve understood</h2>
          <dl>{fieldLabels.map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{chat.context[key] || "Not provided yet"}</dd></div>)}</dl>
          {chat.context.confirmed ? <p role="status">Details confirmed. Google connection is optional.</p> : <>
            <div className={styles.actions}>
              <button type="button" className="button outline" disabled={!completeDetails || chat.busy || confirming || chat.loading} onClick={() => void confirmDetails()}>{confirming ? "Confirming…" : "Confirm details"}</button>
              <button type="button" className="text-link" disabled={chat.busy || confirming} onClick={() => window.dispatchEvent(new Event("branvidia:review-business"))}>Edit details</button>
            </div>
            {!completeDetails && <p>Fill in all five details before confirming. You can keep chatting or choose Edit details.</p>}
            {chat.busy && <p>Stop the current reply before confirming or editing details.</p>}
          </>}
          {chat.context.confirmed && <button type="button" className="text-link" disabled={chat.busy} onClick={() => window.dispatchEvent(new Event("branvidia:review-business"))}>Edit details</button>}
          {confirmationError && <p role="alert">{confirmationError}</p>}
        </section>
      )}
      {analysis.state.status === "complete" && analysis.state.report && <p className={styles.ready} role="status">Your report is ready. <button type="button" className="text-link" onClick={() => window.dispatchEvent(new Event("branvidia:open-report"))}>Open your report</button></p>}
      <div className="composer-area">
        {asksBusinessType && !chat.busy && <div className={styles.quickReplies} role="group" aria-label="Business type suggestions">{["Local shop", "Professional services", "Restaurant or café"].map(category => <button key={category} type="button" disabled={!chat.available || voiceBusy} onClick={() => void chat.send(`My business category is ${category}.`)}>{category}</button>)}</div>}
        {chat.error && (
          <div className="chat-error" role="alert" aria-label="Chat error">
            <p>{chat.error}</p>
            <button
              className="text-link"
              onClick={chat.retry}
                disabled={chat.busy || voiceBusy}
            >
              <RotateCcw size={14} /> Retry response
            </button>
          </div>
        )}
        <form
          className="composer"
          onSubmit={(event) => {
            event.preventDefault();
            void chat.send();
          }}
        >
          <label className="sr-only" htmlFor={id}>
            Message the Branvidia assistant
          </label>
          <textarea
            ref={input}
            id={id}
            placeholder={voiceBusy ? "Finish the voice turn or end voice to type…" : "Tell us about your business…"}
            value={chat.draft}
            maxLength={interfaceLimits.draftCharacters}
            disabled={chat.busy || voiceBusy}
            onChange={(event) => chat.setDraft(event.target.value)}
            aria-describedby={`${id}-availability`}
            onKeyDown={(event) => {
              if (
                event.key === "Enter" &&
                !event.shiftKey &&
                !event.nativeEvent.isComposing
              ) {
                event.preventDefault();
                void chat.send();
              }
            }}
          />
          <div className="composer-toolbar">
            <span>
            {chat.busy ? "Responding…" : voiceBusy ? "Voice conversation active…" : "Branvidia assistant · AI"}
            </span>
            <div>
              <VoiceAgent available={chat.voiceAvailable} maxAudioSeconds={chat.voiceMaxAudioSeconds} chatBusy={chat.busy} onBusyChange={setVoiceBusy} />
              {chat.busy ? (
                <button
                  type="button"
                  className="send-button"
                  onClick={chat.stop}
                  aria-label="Stop response"
                >
                  <Square size={16} />
                </button>
              ) : (
                <button
                  type="submit"
                  className="send-button"
                  disabled={
                    !chat.available || chat.loading || voiceBusy || !chat.draft.trim()
                  }
                  aria-label="Send message"
                >
                  <ArrowUp size={20} />
                </button>
              )}
            </div>
          </div>
        </form>
        <p id={`${id}-availability`} className="composer-note">
          {chat.busy
            ? "Stop the current reply to send another message. "
            : voiceBusy
              ? "Finish or cancel the voice turn to send a text message. "
              : chat.loading
            ? "Loading your conversation…"
            : !chat.available
              ? "AI chat is unavailable until its API connection is configured. "
              : !chat.voiceAvailable
                ? "Voice is unavailable until its server-side voice and chat services are configured. "
                : "Voice is optional and starts only when you choose it. "}
          Avoid sharing passwords or sensitive information.{" "}
          {chat.available &&
            chat.provider &&
            `Messages are processed by ${chat.provider}.`}
        </p>
        <span role="status" className="sr-only">
          {chat.busy
            ? "Assistant is responding."
            : chat.error
              ? "Response interrupted."
              : chat.messages.length
                ? "Response complete."
                : ""}
        </span>
      </div>
    </div>
  );
}
