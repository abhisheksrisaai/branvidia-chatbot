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
import { BusinessEditor } from "@/features/business/business-editor";
import { GoogleConnection } from "@/features/google/google-connection";
import { useGoogleConnection } from "@/features/google/google-provider";
import Link from "next/link";
import { MessageContent } from "./message-content";
import { VoiceAgent } from "@/features/voice/voice-agent";
export function Conversation({ compact = false }: { compact?: boolean }) {
  const chat = useConversation();
  const google = useGoogleConnection();
  const input = useRef<HTMLTextAreaElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const id = useId();
  const [voiceBusy, setVoiceBusy] = useState(false);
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
                disabled={chat.busy || voiceBusy}
                onClick={() => {
                  chat.setDraft(starter);
                  input.current?.focus();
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
      <div className="composer-area">
        {chat.context.businessName && !chat.context.confirmed && (
          <div className="inline-business-review">
            <p>Does this sound right? Review the details we’ve understood.</p>
            <BusinessEditor />
          </div>
        )}
        {chat.context.confirmed && (
          <>
            <div className="context-ready">
              Business details confirmed. Google connection is optional.
            </div>
            <GoogleConnection inline />
            {google.status?.selectedProfile && (
              <p className="privacy-line">
                {google.status.selectedProfile.source === "demo" ? "Fictional demo selected. " : "Google profile selected. "}<Link href="/workspace?view=report" onClick={() => window.dispatchEvent(new Event("branvidia:open-report"))}>{google.status.selectedProfile.source === "demo" ? "Continue to demo analysis" : "Continue to Google analysis"}</Link>
              </p>
            )}
          </>
        )}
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
          {chat.loading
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
