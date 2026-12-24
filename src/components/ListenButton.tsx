"use client";

import { SpeakerIcon, StopIcon } from "./icons";
import { useLanguage } from "./LanguageProvider";
import { useSpeech } from "./SpeechProvider";

export function ListenButton({ text }: { text: string }) {
  const { t } = useLanguage();
  const { current, status, speak, stop } = useSpeech();
  const active = current === text && status !== "idle";
  return (
    <button
      type="button"
      onClick={() => (active ? stop() : speak(text))}
      className="inline-flex min-h-12 items-center gap-2 rounded-full border-2 border-leaf bg-white px-5 font-semibold text-leaf active:bg-counter"
    >
      {active ? <StopIcon /> : <SpeakerIcon />}
      <span aria-live="polite">{!active ? t("listen") : status === "loading" ? t("loadingVoice") : t("stop")}</span>
    </button>
  );
}
