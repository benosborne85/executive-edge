"use client";

import { useEffect, useRef, useState } from "react";
import { MAX_RESPONSE_CHARS } from "@/ai/contracts";
import { speakingMetrics } from "@/ai/heuristics";
import { loadDraft, saveDraft } from "@/lib/prefs";
import { Button, Notice, cx } from "./ui";
import { Timer } from "./Timer";

/* Minimal typing for the Web Speech API, which is not in lib.dom for all browsers. */
interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}
function getSpeechRecognition(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export interface SubmittedResponse {
  text: string;
  inputMethod: "text" | "voice";
  durationSeconds: number | null;
}

/**
 * Text or voice response. Audio stays in memory for replay during this
 * session only and is never uploaded or stored. Transcription, when enabled,
 * uses the browser's speech service and is always editable.
 */
export function ResponseInput({
  draftKey,
  targetSeconds,
  timerEnabled,
  speechEnabled,
  preferVoice,
  busy,
  submitLabel,
  onSubmit,
}: {
  draftKey: string;
  targetSeconds: number;
  timerEnabled: boolean;
  speechEnabled: boolean;
  preferVoice: boolean;
  busy: boolean;
  submitLabel: string;
  onSubmit: (r: SubmittedResponse) => void;
}) {
  const [text, setText] = useState("");
  const [mode, setMode] = useState<"text" | "voice">(preferVoice ? "voice" : "text");
  const [started, setStarted] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [recording, setRecording] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [recordSeconds, setRecordSeconds] = useState<number | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [interim, setInterim] = useState("");
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const recordStartRef = useRef<number>(0);
  const usedVoiceRef = useRef(false);

  useEffect(() => {
    setText(loadDraft(draftKey));
  }, [draftKey]);
  useEffect(() => {
    saveDraft(draftKey, text);
  }, [draftKey, text]);
  useEffect(
    () => () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      recognitionRef.current?.stop();
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const canRecord = typeof window !== "undefined" && typeof window.MediaRecorder !== "undefined" && !!navigator.mediaDevices?.getUserMedia;
  const SR = speechEnabled ? getSpeechRecognition() : null;

  async function startRecording() {
    setMicError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const chunks: Blob[] = [];
      const rec = new MediaRecorder(stream);
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      rec.onstop = () => {
        if (audioUrl) URL.revokeObjectURL(audioUrl);
        setAudioUrl(URL.createObjectURL(new Blob(chunks, { type: rec.mimeType })));
        stream.getTracks().forEach((t) => t.stop());
      };
      rec.start();
      recorderRef.current = rec;
      recordStartRef.current = Date.now();
      setRecording(true);
      setStarted(true);
      usedVoiceRef.current = true;
      if (SR) {
        const r = new SR();
        r.continuous = true;
        r.interimResults = true;
        r.lang = "en-GB";
        r.onresult = (e) => {
          let finalText = "";
          let interimText = "";
          for (let i = e.resultIndex; i < e.results.length; i++) {
            const res = e.results[i];
            if (res.isFinal) finalText += res[0].transcript;
            else interimText += res[0].transcript;
          }
          if (finalText) setText((t) => (t ? `${t.trimEnd()} ${finalText.trim()}` : finalText.trim()));
          setInterim(interimText);
        };
        r.onerror = (e) => setMicError(e.error === "not-allowed" ? "Transcription was blocked. Type or correct your transcript below." : "Transcription stopped. You can type or correct your transcript below.");
        r.onend = () => setInterim("");
        recognitionRef.current = r;
        try {
          r.start();
        } catch {
          /* already started */
        }
      }
    } catch {
      setMicError("Microphone access was not available. You can type your response instead.");
      setMode("text");
    }
  }

  function stopRecording() {
    recorderRef.current?.stop();
    recognitionRef.current?.stop();
    setRecording(false);
    setRecordSeconds(Math.round((Date.now() - recordStartRef.current) / 1000));
  }

  const trimmed = text.trim();
  const metrics = speakingMetrics(trimmed, recordSeconds);

  function submit() {
    if (!trimmed || busy) return;
    if (recording) stopRecording();
    onSubmit({
      text: trimmed.slice(0, MAX_RESPONSE_CHARS),
      inputMethod: usedVoiceRef.current ? "voice" : "text",
      durationSeconds: recordSeconds ?? (started ? elapsed : null),
    });
  }

  return (
    <div className="space-y-4">
      {timerEnabled && <Timer seconds={targetSeconds} running={started && !busy} onElapsed={setElapsed} />}

      <div role="tablist" aria-label="Response method" className="inline-flex rounded-xl border border-line bg-surface p-1 text-sm">
        {(["text", "voice"] as const).map((m) => (
          <button
            key={m}
            role="tab"
            type="button"
            aria-selected={mode === m}
            onClick={() => setMode(m)}
            className={cx("rounded-lg px-3 py-1.5", mode === m ? "bg-accent-soft text-accent" : "text-muted")}
          >
            {m === "text" ? "Type" : "Speak"}
          </button>
        ))}
      </div>

      {mode === "voice" && (
        <div className="space-y-3 rounded-xl border border-line bg-surface p-4">
          {!canRecord ? (
            <Notice tone="warn">Recording isn&rsquo;t supported in this browser. Please type your response.</Notice>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-3">
                {recording ? (
                  <Button variant="danger" onClick={stopRecording}>
                    <span className="h-2.5 w-2.5 rounded-full bg-bad" aria-hidden="true" /> Stop recording
                  </Button>
                ) : (
                  <Button variant="secondary" onClick={startRecording} disabled={busy}>
                    {audioUrl ? "Record again" : "Start recording"}
                  </Button>
                )}
                <span className="text-sm text-muted" aria-live="polite">
                  {recording ? "Recording…" : audioUrl ? "Recorded. Replay below." : "Speak your answer aloud."}
                </span>
              </div>
              {audioUrl && !recording && (
                // eslint-disable-next-line jsx-a11y/media-has-caption
                <audio controls src={audioUrl} className="w-full" aria-label="Replay your recording" />
              )}
              <p className="text-xs text-muted">
                {SR
                  ? "Your browser's speech service is transcribing. Some browsers send audio to an external service for this. Check and correct the transcript below before submitting."
                  : "Transcription is off. After speaking, type a short transcript of what you said below so it can be assessed. Turn on browser transcription in Settings if you prefer."}{" "}
                Audio is kept only on this page and is discarded when you leave.
              </p>
              {micError && <Notice tone="warn">{micError}</Notice>}
            </>
          )}
        </div>
      )}

      <div>
        <label htmlFor={`resp-${draftKey}`} className="mb-1.5 block text-sm font-medium">
          {mode === "voice" ? "Transcript (editable)" : "Your response"}
        </label>
        <textarea
          id={`resp-${draftKey}`}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (!started) setStarted(true);
          }}
          maxLength={MAX_RESPONSE_CHARS}
          rows={7}
          placeholder={mode === "voice" ? "Your words appear here, or type what you said." : "Respond as you would say it out loud."}
          className="w-full rounded-xl border border-line bg-surface p-3 text-[15px] leading-relaxed text-ink placeholder:text-muted/70"
        />
        {interim && <p className="mt-1 text-sm italic text-muted">{interim}</p>}
        <p className="mt-1 text-xs text-muted">
          {metrics.words} words
          {metrics.wordsPerMinute ? ` · ${metrics.wordsPerMinute} words per minute` : ""}
          {metrics.fillerCount ? ` · ${metrics.fillerCount} filler word${metrics.fillerCount === 1 ? "" : "s"}` : ""}
          <span className="sr-only"> (descriptive measurements only)</span>
        </p>
      </div>

      <Button onClick={submit} disabled={!trimmed || busy} className="w-full sm:w-auto">
        {busy ? "Working…" : submitLabel}
      </Button>
    </div>
  );
}
