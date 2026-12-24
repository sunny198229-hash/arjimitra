"use client";

import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { getLanguage, isLanguageCode, langTag, SPOKEN_LANGUAGES, type LanguageCode } from "@/config/languages";
import { getSpeech, toErrorCode } from "@/lib/browser-api";
import { hasConsent } from "@/lib/consent";
import type { ErrorCode } from "@/lib/errors";
import { useLanguage } from "./LanguageProvider";

type Status = "idle" | "loading" | "playing";
type SpeechState = {
  /** The text being loaded or played */
  current: string | null;
  status: Status;
  error: ErrorCode | null;
  /** The language to hear instead, chosen by someone whose own has no voice yet */
  second: LanguageCode | null;
  /** For a tap on Listen */
  speak: (text: string) => void;
  /** For speech nobody asked for. Silent until the person has agreed to use Sarvam AI. */
  announce: (text: string) => void;
  stop: () => void;
};

/** Hindi and English first: nearly everyone who needs this knows one of them. */
const CHOICES = [...SPOKEN_LANGUAGES].filter((l) => l.code !== "hinglish").sort((a, b) => Number(b.code === "hi-IN") - Number(a.code === "hi-IN"));
const SECOND_LANGUAGE_KEY = "arjimitra.second-language";
const SpeechContext = createContext<SpeechState | null>(null);

/** Plays text aloud, one thing at a time. Asks for a second language when the user's own has no voice. */
export function SpeechProvider({ children }: { children: ReactNode }) {
  const { language, t } = useLanguage();
  const path = usePathname();
  const [current, setCurrent] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<ErrorCode | null>(null);
  const [askFor, setAskFor] = useState<string | null>(null);
  const [second, setSecond] = useState<LanguageCode | null>(null);
  const playing = useRef<{ abort: AbortController; audio: HTMLAudioElement } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const saved = localStorage.getItem(SECOND_LANGUAGE_KEY);
    if (isLanguageCode(saved) && getLanguage(saved).voice) setSecond(saved);
  }, []);

  const stop = useCallback(() => {
    playing.current?.abort.abort();
    if (playing.current) {
      playing.current.audio.pause();
      playing.current.audio.currentTime = 0;
    }
    playing.current = null;
    setCurrent(null);
    setStatus("idle");
  }, []);

  const play = useCallback(
    async (text: string, from: LanguageCode, speakIn: LanguageCode) => {
      stop();
      const session = { abort: new AbortController(), audio: new Audio() };
      playing.current = session;
      setError(null);
      setCurrent(text);
      setStatus("loading");
      try {
        const parts = await getSpeech(text, from, speakIn, session.abort.signal);
        for (const part of parts) {
          if (session.abort.signal.aborted) return;
          session.audio.src = `data:audio/mpeg;base64,${part}`;
          await session.audio.play();
          setStatus("playing");
          await new Promise<void>((resolve, reject) => {
            session.audio.onended = () => resolve();
            session.audio.onerror = () => reject(new Error("audio"));
            session.abort.signal.addEventListener("abort", () => resolve());
          });
        }
      } catch (cause) {
        // NotAllowedError: the browser wants a tap first. The Listen button is still there.
        const blocked = cause instanceof DOMException && cause.name === "NotAllowedError";
        if (!session.abort.signal.aborted && !blocked) setError(toErrorCode(cause));
      }
      if (playing.current === session) stop();
    },
    [stop],
  );

  /** False when the language has no voice and no other one was chosen yet. */
  const tryToSpeak = useCallback(
    (text: string) => {
      const voice = getLanguage(language).voice ? language : second;
      if (voice) void play(text, language, voice);
      return voice !== null;
    },
    [language, second, play],
  );

  const speak = useCallback((text: string) => void (tryToSpeak(text) || setAskFor(text)), [tryToSpeak]);

  useEffect(() => {
    if (askFor) dialog.current?.showModal();
    else dialog.current?.close();
  }, [askFor]);

  const announce = useCallback(
    (text: string) => {
      stop();
      // Never opens a dialog here: one that nobody asked for would cover the buttons.
      if (hasConsent()) tryToSpeak(text);
    },
    [tryToSpeak, stop],
  );

  // Leaving a screen, or changing the language, stops the voice.
  useEffect(
    () => () => {
      stop();
      setAskFor(null);
      setError(null);
    },
    [stop, language, path],
  );
  // The browser's own back and forward buttons, also between the questions of one form.
  useEffect(() => {
    window.addEventListener("popstate", stop);
    return () => window.removeEventListener("popstate", stop);
  }, [stop]);

  const value = useMemo(() => ({ current, status, error, second, speak, announce, stop }), [current, status, error, second, speak, announce, stop]);

  return (
    <SpeechContext.Provider value={value}>
      {children}
      <dialog
        ref={dialog}
        onClose={() => setAskFor(null)}
        aria-labelledby="second-language-title"
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl bg-white p-5 text-ink backdrop:bg-ink/60"
      >
        <h2 id="second-language-title" className="text-xl font-bold">
          {t("chooseVoiceTitle")}
        </h2>
        <p className="mt-2 text-muted">{t("chooseVoiceBody")}</p>
        <ul className="mt-4 grid grid-cols-2 gap-2">
          {CHOICES.map((option) => (
            <li key={option.code}>
              <button
                type="button"
                lang={langTag(option.code)}
                className="min-h-14 w-full rounded-xl border-2 border-line px-2 text-lg font-semibold active:bg-counter"
                onClick={() => {
                  const text = askFor;
                  localStorage.setItem(SECOND_LANGUAGE_KEY, option.code);
                  setSecond(option.code);
                  setAskFor(null);
                  if (text) void play(text, language, option.code);
                }}
              >
                {option.nativeName}
              </button>
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => setAskFor(null)} className="mt-4 min-h-12 w-full font-semibold text-leaf underline">
          {t("stop")}
        </button>
      </dialog>
    </SpeechContext.Provider>
  );
}

export function useSpeech(): SpeechState {
  const value = useContext(SpeechContext);
  if (!value) throw new Error("useSpeech must be used inside SpeechProvider");
  return value;
}
