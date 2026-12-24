"use client";

import { useState, type FormEvent } from "react";
import type { LanguageCode } from "@/config/languages";
import { toErrorCode, transcribeClip } from "@/lib/browser-api";
import { requireConsent } from "@/lib/consent";
import type { ErrorCode } from "@/lib/errors";
import { MicIcon, StopIcon } from "./icons";
import { useLanguage } from "./LanguageProvider";
import { useSpeech } from "./SpeechProvider";
import { MAX_SECONDS, useRecorder } from "./useRecorder";

type Props = {
  language: LanguageCode;
  /** A smaller microphone, for screens with more on them */
  compact?: boolean;
  /** What the app is doing with the last message, or null when it is ready for another */
  busy: string | null;
  onStart: () => void;
  onText: (text: string) => void;
  onError: (code: ErrorCode) => void;
};

/** One large microphone button, with typing as the other way to say the same thing. */
export function VoiceInput({ language, compact, busy, onStart, onText, onError }: Props) {
  const { t } = useLanguage();
  const speech = useSpeech();
  const [writing, setWriting] = useState(false);
  const [typed, setTyped] = useState("");
  const [blocked, setBlocked] = useState(false);

  const recorder = useRecorder(
    async (clip) => {
      setWriting(true);
      try {
        onText(await transcribeClip(clip, language));
      } catch (error) {
        onError(toErrorCode(error));
      } finally {
        setWriting(false);
      }
    },
    (error) => (error.code === "mic_denied" ? setBlocked(true) : onError(error.code)),
    () => setBlocked(false),
  );
  const working = writing || busy !== null;

  function submit(event: FormEvent) {
    event.preventDefault();
    const text = typed.trim();
    if (!text || working) return;
    speech.stop();
    onStart();
    onText(text);
    setTyped("");
  }

  return (
    <>
      <div className={`flex flex-col items-center text-center ${compact ? "gap-1" : "gap-4"}`}>
        <button
          type="button"
          disabled={working}
          aria-describedby="mic-status"
          aria-label={t(blocked ? "allowMic" : recorder.recording ? "stopSpeaking" : "speak")}
          onClick={() => {
            if (recorder.recording) return recorder.stop();
            speech.stop();
            void requireConsent().then(() => {
              onStart();
              return recorder.start();
            }, () => {});
          }}
          data-mic={writing ? "transcribing" : recorder.recording ? "recording" : blocked ? "blocked" : "ready"}
          className={`relative flex shrink-0 ${compact ? "size-20" : "size-36"} items-center justify-center rounded-full disabled:bg-line disabled:text-muted ${
            recorder.recording ? "recording bg-marigold text-ink" : blocked ? "border-4 border-marigold bg-white text-ink" : "bg-leaf text-white active:bg-leaf-dark"
          }`}
        >
          {recorder.recording && (
            <svg viewBox="0 0 100 100" aria-hidden="true" className="absolute inset-0 size-full -rotate-90">
              <circle cx="50" cy="50" r="47" fill="none" stroke="#1e2a69" strokeWidth="5" pathLength={MAX_SECONDS} strokeDasharray={`${recorder.secondsLeft} ${MAX_SECONDS}`} />
            </svg>
          )}
          {recorder.recording ? <StopIcon size={compact ? 36 : 60} /> : <MicIcon size={compact ? 40 : 68} />}
        </button>
        <p id="mic-status" role="status" className="text-xl font-bold">
          {writing ? t("writing") : (busy ?? t(blocked ? "allowMic" : recorder.recording ? "stopSpeaking" : "speak"))}
        </p>
        {blocked && <p className="text-base">{t("micHelp")}</p>}
        {recorder.recording && (
          <p className="-mt-3 tabular-nums">
            {recorder.secondsLeft} {t("secondsLeft")}
          </p>
        )}
      </div>

      <form onSubmit={submit} className={compact ? "mt-2" : "mt-6"}>
        <label htmlFor="typed" className="font-semibold">
          {t("typeHere")}
        </label>
        <textarea
          id="typed"
          dir="auto"
          rows={compact ? 1 : 2}
          maxLength={1000}
          value={typed}
          aria-describedby="typed-hint"
          onChange={(event) => setTyped(event.target.value)}
          onKeyDown={(event) => {
            // While a word is being put together on an Indian-language keyboard, Enter belongs to the keyboard.
            if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
          }}
          className="mt-2 block w-full rounded-xl border-2 border-stone-400 bg-white p-3 text-xl focus:border-leaf"
        />
        <p id="typed-hint" className="mt-1 hidden text-sm text-muted lg:block">
          {t("enterHint")}
        </p>
        <button
          type="submit"
          disabled={working || recorder.recording || !typed.trim()}
          className="mt-3 min-h-14 w-full rounded-xl bg-marigold text-lg font-bold text-ink hover:brightness-95 active:brightness-90 disabled:bg-marigold-soft disabled:text-muted"
        >
          {t("send")}
        </button>
      </form>
    </>
  );
}
