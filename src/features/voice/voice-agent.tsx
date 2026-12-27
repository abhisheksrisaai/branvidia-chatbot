"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, MicOff, Play, Square, Volume2, X } from "lucide-react";
import { useConversation } from "@/features/chat/chat-provider";
import styles from "./voice-agent.module.css";

type Stage = "idle" | "requesting" | "recording" | "transcribing" | "reviewing" | "responding" | "speaking";
type VoiceResponse = {
  transcript: string;
  reply: string;
  audioBase64: string | null;
  speechUnavailable: boolean;
  audioContentType: string | null;
  maxAudioSeconds: number;
};

export function VoiceAgent({
  available,
  maxAudioSeconds,
  chatBusy,
  onBusyChange,
}: {
  available: boolean;
  maxAudioSeconds: number;
  chatBusy: boolean;
  onBusyChange: (busy: boolean) => void;
}) {
  const chat = useConversation();
  const [open, setOpen] = useState(false);
  const [stage, setStage] = useState<Stage>("idle");
  const [error, setError] = useState<string | null>(null);
  const [transcript, setTranscript] = useState("");
  const [reply, setReply] = useState("");
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const recordingStarted = useRef(0);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const chunks = useRef<BlobPart[]>([]);
  const sendOnStop = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const request = useRef<AbortController | null>(null);
  const captureAttempt = useRef(0);
  const player = useRef<HTMLAudioElement | null>(null);
  const audioUrl = useRef<string | null>(null);
  const busy = stage !== "idle" && stage !== "reviewing";

  useEffect(() => onBusyChange(busy), [busy, onBusyChange]);
  useEffect(() => () => {
    captureAttempt.current++;
    request.current?.abort();
    if (timer.current) clearTimeout(timer.current);
    sendOnStop.current = false;
    if (recorder.current && recorder.current.state !== "inactive") recorder.current.stop();
    stream.current?.getTracks().forEach((track) => track.stop());
    player.current?.pause();
    if (audioUrl.current) URL.revokeObjectURL(audioUrl.current);
  }, []);

  useEffect(() => {
    if (stage !== "recording") return;
    const interval = setInterval(() => setRecordingSeconds(Math.min(maxAudioSeconds, Math.floor((Date.now() - recordingStarted.current) / 1000))), 250);
    return () => clearInterval(interval);
  }, [stage, maxAudioSeconds]);

  const stopPlayback = useCallback(() => {
    player.current?.pause();
    if (player.current) player.current.currentTime = 0;
    if (audioUrl.current) URL.revokeObjectURL(audioUrl.current);
    player.current = null;
    audioUrl.current = null;
  }, []);

  function stopCapture(discard: boolean) {
    sendOnStop.current = !discard;
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const active = recorder.current;
    if (active && active.state !== "inactive") active.stop();
    if (discard) {
      stream.current?.getTracks().forEach((track) => track.stop());
      stream.current = null;
      recorder.current = null;
      setStage("idle");
    }
  }

  async function sendRecording(blob: Blob) {
    const controller = new AbortController();
    request.current = controller;
    setStage("transcribing");
    setError(null);
    setAudioBlocked(false);
    try {
      const response = await fetch("/api/voice/transcribe", {
        method: "POST",
        headers: { "Content-Type": blob.type.split(";", 1)[0] || "audio/webm" },
        body: blob,
        cache: "no-store",
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(90000)]),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok)
        throw new Error(typeof body?.error?.message === "string" ? body.error.message : "Voice could not complete. Try again or continue by text.");
      const result = body as { transcript: string };
      setTranscript(result.transcript);
      setStage("reviewing");
    } catch (cause) {
      if (!controller.signal.aborted) {
        setError(cause instanceof Error ? cause.message : "Voice could not complete. Try again or continue by text.");
      }
      setStage("idle");
    } finally {
      if (request.current === controller) request.current = null;
    }
  }

  async function sendTranscript() {
    const cleaned = transcript.trim();
    if (!cleaned || cleaned.length > 2000) {
      setError("Please check the transcript and keep it under 2,000 characters.");
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setStage("responding");
    setError(null);
    setAudioBlocked(false);
    try {
      const response = await fetch("/api/voice/turn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript: cleaned }),
        cache: "no-store",
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(90000)]),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok)
        throw new Error(typeof body?.error?.message === "string" ? body.error.message : "Voice could not complete. Try again or continue by text.");
      const result = body as VoiceResponse;
      setTranscript(result.transcript);
      setReply(result.reply);
      await chat.reload();
      if (result.audioBase64 && result.audioContentType) {
        const bytes = Uint8Array.from(atob(result.audioBase64), (char) => char.charCodeAt(0));
        const url = URL.createObjectURL(new Blob([bytes], { type: result.audioContentType }));
        audioUrl.current = url;
        const audio = new Audio(url);
        player.current = audio;
        audio.onended = () => {
          stopPlayback();
          setStage("idle");
        };
        audio.onerror = () => {
          stopPlayback();
          setError("The spoken reply could not be played. Your text reply is available in the conversation.");
          setStage("idle");
        };
        setStage("speaking");
        try {
          await audio.play();
        } catch {
          setAudioBlocked(true);
          setStage("idle");
        }
      } else {
        setError(result.speechUnavailable ? "Your text reply is ready, but speech could not be generated." : "Your reply is ready in the conversation.");
        setStage("idle");
      }
    } catch (cause) {
      if (!controller.signal.aborted) {
        setError(cause instanceof Error ? cause.message : "Voice could not complete. Try again or continue by text.");
        void chat.reload();
      }
      setStage("idle");
    } finally {
      if (request.current === controller) request.current = null;
    }
  }

  async function startCapture(allowActiveStage = false) {
    if (chatBusy || !available || (stage !== "idle" && !allowActiveStage)) return;
    setError(null);
    setAudioBlocked(false);
    stopPlayback();
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("This browser does not support voice recording. You can continue by text.");
      return;
    }
    const attempt = ++captureAttempt.current;
    setStage("requesting");
    try {
      const captured = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false,
      });
      if (attempt !== captureAttempt.current) {
        captured.getTracks().forEach((track) => track.stop());
        return;
      }
      stream.current = captured;
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/mp4")
          ? "audio/mp4"
          : "";
      const active = new MediaRecorder(captured, mimeType ? { mimeType, audioBitsPerSecond: 64000 } : undefined);
      recorder.current = active;
      chunks.current = [];
      sendOnStop.current = false;
      active.ondataavailable = (event) => { if (event.data.size) chunks.current.push(event.data); };
      active.onstop = () => {
        const blob = new Blob(chunks.current, { type: active.mimeType || "audio/webm" });
        chunks.current = [];
        captured.getTracks().forEach((track) => track.stop());
        stream.current = null;
        recorder.current = null;
        if (sendOnStop.current && blob.size > 256) void sendRecording(blob);
        else setStage("idle");
      };
      active.start();
      recordingStarted.current = Date.now();
      setRecordingSeconds(0);
      setStage("recording");
      timer.current = setTimeout(() => stopCapture(false), maxAudioSeconds * 1000);
    } catch {
      if (attempt === captureAttempt.current) {
        setStage("idle");
        setError("Microphone access was denied or unavailable. You can allow it in browser settings or continue by text.");
      }
    }
  }

  function endVoice() {
    captureAttempt.current++;
    request.current?.abort();
    request.current = null;
    if (recorder.current) stopCapture(true);
    stopPlayback();
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    setStage("idle");
    setOpen(false);
  }

  return (
    <div className={styles.root}>
      <button
        type="button"
        className="icon-button"
        disabled={!available || chatBusy}
        aria-label="Start voice conversation"
        aria-expanded={open}
        onClick={() => open ? endVoice() : setOpen(true)}
        title={available ? "Start a voice conversation" : "Voice service is not configured"}
      >
        <Mic size={19} />
      </button>
      {open && (
        <section className={styles.panel} aria-label="Voice conversation">
          <div className={styles.heading}>
            <div><span className={styles.liveDot} /> Voice assistant · AI</div>
            <button type="button" className={styles.close} aria-label="End voice conversation" onClick={endVoice}><X size={17} /></button>
          </div>
          <p className={styles.privacy}>Your recording is sent to Cloudflare for transcription. This app does not save audio. Microphone access starts only when you choose Start speaking.</p>
          <div className={styles.controls}>
            {stage === "idle" && (
              <button type="button" className="button primary" disabled={chatBusy} onClick={() => void startCapture()}>
                <Mic size={16} /> {reply ? "Start another voice message" : "Start speaking"}
              </button>
            )}
            {stage === "recording" && (
              <>
                <span className={styles.recording}><span /> Recording <time aria-label="Recording duration">{Math.floor(recordingSeconds / 60)}:{String(recordingSeconds % 60).padStart(2, "0")}</time> · up to {maxAudioSeconds} seconds</span>
                <button type="button" className="button primary" onClick={() => stopCapture(false)}><Square size={15} /> Stop & review recording</button>
                <button type="button" className="button outline" onClick={() => stopCapture(true)}>Cancel</button>
              </>
            )}
            {stage === "requesting" && (
              <>
                <span role="status" className={styles.status}><span className={styles.spinner} /> Requesting microphone access…</span>
                <button type="button" className="button outline" onClick={() => { captureAttempt.current++; setStage("idle"); }}>Cancel</button>
              </>
            )}
            {stage === "transcribing" && (
              <>
                <span role="status" className={styles.status}><span className={styles.spinner} /> Transcribing your recording…</span>
                <button type="button" className="button outline" onClick={() => { request.current?.abort(); setStage("idle"); }}>Stop voice turn</button>
              </>
            )}
            {stage === "reviewing" && (
              <>
                <label className={styles.transcriptLabel} htmlFor="voice-transcript">Review or correct what I heard</label>
                <textarea id="voice-transcript" className={styles.transcriptInput} value={transcript} maxLength={2000} onChange={(event) => setTranscript(event.target.value)} />
                <p className={styles.previewNote}>This preview has not been sent to the assistant. Correct it, then Send or Cancel.</p>
                {(!transcript.trim() || chatBusy) && <p className={styles.previewNote}>{chatBusy ? "Stop the current reply before sending this transcript." : "Add or record a message before sending."}</p>}
                <div className={styles.reviewActions}>
                  <button type="button" className="button primary" disabled={!transcript.trim() || chatBusy} onClick={() => void sendTranscript()}>Send to assistant</button>
                  <button type="button" className="button outline" onClick={() => { setTranscript(""); setError(null); void startCapture(true); }}><Mic size={15} /> Record again</button>
                  <button type="button" className="button outline" onClick={() => { setTranscript(""); setStage("idle"); }}>Cancel</button>
                </div>
              </>
            )}
            {stage === "responding" && (
              <>
                <span role="status" className={styles.status}><span className={styles.spinner} /> Preparing your answer…</span>
                <button type="button" className="button outline" onClick={() => { request.current?.abort(); setStage("idle"); }}>Stop voice turn</button>
              </>
            )}
            {stage === "speaking" && (
              <span role="status" className={styles.status}><Volume2 size={17} /> Speaking · <button type="button" className={styles.textButton} onClick={() => { stopPlayback(); setStage("idle"); }}>Stop speaking</button> · <button type="button" className={styles.textButton} onClick={() => { setReply(""); setTranscript(""); void startCapture(true); }}>Interrupt and speak</button></span>
            )}
            {audioBlocked && reply && stage === "idle" && (
              <button type="button" className="button outline" onClick={() => {
                const active = player.current;
                if (!active) return;
                setAudioBlocked(false);
                setStage("speaking");
                void active.play().catch(() => { setAudioBlocked(true); setStage("idle"); });
              }}><Play size={15} /> Play reply</button>
            )}
          </div>
          <span className="sr-only" aria-live="polite">{stage === "recording" ? "Recording. Stop and review when ready." : stage === "reviewing" ? "Transcript ready to review before sending." : ""}</span>
          {error && <p className={styles.error} role="alert">{error}</p>}
          {reply && <div className={styles.exchange}><p><strong>You said</strong>{transcript}</p><p><strong>Assistant</strong>{reply}</p></div>}
          <p className={styles.note}><MicOff size={14} /> No camera, wake word or background recording. End voice to close the controls.</p>
        </section>
      )}
    </div>
  );
}
