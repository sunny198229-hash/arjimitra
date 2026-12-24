"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { GlobeIcon, MicIcon, StopIcon } from "@/components/icons";
import { useLanguage } from "@/components/LanguageProvider";
import { ListenButton } from "@/components/ListenButton";
import { SpeechProvider, useSpeech } from "@/components/SpeechProvider";
import { useRecorder } from "@/components/useRecorder";
import type { LanguageCode } from "@/config/languages";
import { getReply, toErrorCode, transcribeClip } from "@/lib/browser-api";
import type { ErrorCode } from "@/lib/errors";

const CONSENT_KEY = "arjimitra.consent";

export default function TestPage() {
  const router = useRouter();
  const { language, ready } = useLanguage();
  const [consent, setConsent] = useState<boolean | null>(null);

  useEffect(() => setConsent(sessionStorage.getItem(CONSENT_KEY) === "yes"), []);
  useEffect(() => {
    if (ready && !language) router.replace("/");
  }, [ready, language, router]);

  if (!language || consent === null) return null;
  return (
    <SpeechProvider key={language}>
      <Header />
      {consent ? (
        <VoiceTest language={language} />
      ) : (
        <Consent
          onAgree={() => {
            sessionStorage.setItem(CONSENT_KEY, "yes");
            setConsent(true);
          }}
        />
      )}
    </SpeechProvider>
  );
}

function Header() {
  const { t } = useLanguage();
  return (
    <header className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-lg font-bold text-leaf">ArjiMitra</p>
      <Link href="/" className="inline-flex min-h-12 items-center gap-2 font-semibold text-leaf underline">
        <GlobeIcon />
        {t("changeLanguage")}
      </Link>
    </header>
  );
}

function Consent({ onAgree }: { onAgree: () => void }) {
  const { t } = useLanguage();
  const { stop, error } = useSpeech();
  return (
    <section className="mt-6">
      <h1 className="text-2xl font-bold">{t("consentTitle")}</h1>
      <p className="mt-3 text-xl">{t("consentBody")}</p>
      <div className="mt-5">
        <ListenButton text={t("consentBody")} />
      </div>
      <ErrorMessage code={error} />
      <button
        type="button"
        onClick={() => {
          stop();
          onAgree();
        }}
        className="mt-8 min-h-16 w-full rounded-xl bg-leaf px-4 text-xl font-bold text-white active:bg-leaf-dark"
      >
        {t("consentAgree")}
      </button>
    </section>
  );
}

function VoiceTest({ language }: { language: LanguageCode }) {
  const { t } = useLanguage();
  const speech = useSpeech();
  const [step, setStep] = useState<"idle" | "writing" | "thinking">("idle");
  const [typed, setTyped] = useState("");
  const [said, setSaid] = useState("");
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState<ErrorCode | null>(null);

  async function run(getText: () => string | Promise<string>) {
    speech.stop();
    setError(null);
    setSaid("");
    setAnswer("");
    try {
      const text = await getText();
      setSaid(text);
      setStep("thinking");
      const reply = await getReply(text, language);
      setAnswer(reply);
      setTyped("");
      speech.speak(reply);
    } catch (cause) {
      setError(toErrorCode(cause));
    } finally {
      setStep("idle");
    }
  }

  const recorder = useRecorder(
    (clip) => {
      setStep("writing");
      void run(() => transcribeClip(clip, language));
    },
    (cause) => setError(cause.code),
  );
  const busy = step !== "idle";

  function submit(event: FormEvent) {
    event.preventDefault();
    const text = typed.trim();
    if (text && !busy) void run(() => text);
  }

  return (
    <>
      <h1 className="mt-4 text-2xl font-bold">{t("testTitle")}</h1>
      <p className="mt-1">{t("testIntro")}</p>

      <div className="mt-7 flex flex-col items-center gap-4 text-center">
        <button
          type="button"
          disabled={busy}
          aria-describedby="mic-status"
          aria-label={recorder.recording ? t("stopSpeaking") : t("speak")}
          onClick={() => {
            if (recorder.recording) return recorder.stop();
            speech.stop();
            setError(null);
            void recorder.start();
          }}
          className={`flex size-36 items-center justify-center rounded-full disabled:bg-line disabled:text-muted ${
            recorder.recording ? "recording bg-marigold text-ink" : "bg-leaf text-white active:bg-leaf-dark"
          }`}
        >
          {recorder.recording ? <StopIcon size={60} /> : <MicIcon size={68} />}
        </button>
        <p id="mic-status" role="status" className="text-xl font-bold">
          {step === "writing" ? t("writing") : step === "thinking" ? t("thinking") : recorder.recording ? t("stopSpeaking") : t("speak")}
        </p>
        {recorder.recording && (
          <p className="-mt-3 tabular-nums">
            {recorder.secondsLeft} {t("secondsLeft")}
          </p>
        )}
      </div>

      <ErrorMessage code={error ?? speech.error} />

      {said && (
        <section className="mt-6">
          <h2 className="font-semibold text-muted">{t("youSaid")}</h2>
          <p dir="auto" className="text-xl break-words">
            {said}
          </p>
        </section>
      )}
      {answer && (
        <section className="mt-5 rounded-xl border-2 border-line bg-white p-4">
          <h2 className="font-semibold text-muted">{t("answer")}</h2>
          <p dir="auto" className="mb-4 text-2xl leading-relaxed break-words">
            {answer}
          </p>
          <ListenButton text={answer} />
        </section>
      )}

      <form onSubmit={submit} className="mt-8 border-t-2 border-line pt-5">
        <label htmlFor="typed" className="font-semibold">
          {t("typeHere")}
        </label>
        <textarea
          id="typed"
          dir="auto"
          rows={2}
          maxLength={1000}
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          className="mt-2 block w-full rounded-xl border-2 border-line bg-white p-3 text-xl"
        />
        <button
          type="submit"
          disabled={busy || recorder.recording || !typed.trim()}
          className="mt-3 min-h-14 w-full rounded-xl border-2 border-leaf bg-white text-lg font-bold text-leaf active:bg-counter disabled:border-line disabled:text-muted"
        >
          {t("send")}
        </button>
      </form>
    </>
  );
}

function ErrorMessage({ code }: { code: ErrorCode | null }) {
  const { t } = useLanguage();
  return (
    <div role="alert">
      {code && <p className="mt-6 rounded-xl border-2 border-alert bg-white p-4 font-semibold text-alert">{t(`error_${code}`)}</p>}
    </div>
  );
}
