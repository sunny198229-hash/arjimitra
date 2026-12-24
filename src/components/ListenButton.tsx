"use client";

import { getLanguage } from "@/config/languages";
import { SpeakerIcon, StopIcon } from "./icons";
import { useLanguage } from "./LanguageProvider";
import { useSpeech } from "./SpeechProvider";

/** Reads a text aloud. A second tap, or any other step in the app, stops it. */
export function ListenButton({ text }: { text: string }) {
  const { t, language } = useLanguage();
  const { current, status, second, speak, stop } = useSpeech();
  const state = current === text ? status : "idle";
  const hasVoice = getLanguage(language).voice !== null;
  const heardIn = hasVoice ? getLanguage(language).nativeName : second ? getLanguage(second).nativeName : "हिन्दी / English";
  return (
    <span className="inline-flex max-w-full flex-wrap items-center gap-x-3 gap-y-1">
      <button
        type="button"
        data-listen={state}
        aria-label={state === "idle" ? t("listenIn").replace("{language}", heardIn) : t(state === "loading" ? "loadingVoice" : "stop")}
        onClick={() => (state === "idle" ? speak(text) : stop())}
        className={`inline-flex min-h-12 items-center gap-2 rounded-full border-2 border-leaf bg-white px-5 font-semibold text-leaf active:bg-counter ${state === "playing" ? "ring-4 ring-marigold/60" : ""}`}
      >
        {state === "idle" ? <SpeakerIcon /> : state === "loading" ? <span aria-hidden="true" className="size-5 animate-spin rounded-full border-3 border-line border-t-leaf motion-reduce:animate-none" /> : <StopIcon />}
        <span aria-live="polite">{t(state === "idle" ? "listen" : state === "loading" ? "loadingVoice" : "stop")}</span>
      </button>
      {!hasVoice && (
        <span data-voice-note className="text-sm leading-snug text-muted">
          {t("voiceNote").replace("{language}", heardIn)}
        </span>
      )}
    </span>
  );
}
