"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState, type ChangeEvent } from "react";
import { AppScreen, ErrorMessage } from "@/components/AppScreen";
import { CameraIcon, FileIcon } from "@/components/icons";
import { useLanguage } from "@/components/LanguageProvider";
import { ListenButton } from "@/components/ListenButton";
import { PaperResult } from "@/components/PaperResult";
import { NOTICE_TEXT } from "@/components/Samples";
import { useSession } from "@/components/SessionProvider";
import { useSettings } from "@/components/SettingsProvider";
import { useSpeech } from "@/components/SpeechProvider";
import type { LanguageCode } from "@/config/languages";
import { explainPaper, explainSample, sendPaper, toErrorCode, waitForPaper } from "@/lib/browser-api";
import type { ErrorCode } from "@/lib/errors";
import { preparePaper, type PreparedPaper } from "@/lib/prepare-paper";
import { isSampleNotice, SAMPLE_NOTICES } from "@/lib/samples";

export default function PaperPage() {
  return (
    <Suspense>
      <AppScreen>{(language) => <UnderstandPaper language={language} />}</AppScreen>
    </Suspense>
  );
}

type Step = "sendingPaper" | "readingPaper" | "explainingPaper";

function UnderstandPaper({ language }: { language: LanguageCode }) {
  const { t } = useLanguage();
  const speech = useSpeech();
  const [paper, setPaper] = useState<PreparedPaper | null>(null);
  const session = useSession();
  // Coming back from a letter shows the same paper again.
  const result = session.paper?.result ?? null;
  const router = useRouter();
  const wanted = useSearchParams().get("sample");
  const sample = isSampleNotice(wanted) ? wanted : null;
  const { dataSaver } = useSettings();
  const [step, setStep] = useState<Step | null>(null);
  const [pages, setPages] = useState({ read: 0, total: 0 });
  const [error, setError] = useState<ErrorCode | null>(null);
  // Kept so that trying again after a dropped connection does not pay to read the paper twice.
  const jobId = useRef<string | null>(null);
  const leaving = useRef(new AbortController());

  useEffect(() => {
    leaving.current = new AbortController();
    return () => leaving.current.abort();
  }, []);
  useEffect(() => () => void (paper?.preview && URL.revokeObjectURL(paper.preview)), [paper]);

  function startOver() {
    speech.stop();
    jobId.current = null;
    setPaper(null);
    session.update({ paper: null });
    setError(null);
    if (sample) router.replace("/understand");
    window.scrollTo(0, 0);
  }

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    startOver();
    try {
      setPaper(await preparePaper(file, dataSaver));
    } catch (cause) {
      setError(toErrorCode(cause));
    }
  }

  async function explain() {
    if (!paper && !sample) return;
    speech.stop();
    setError(null);
    const { signal } = leaving.current;
    try {
      if (!paper) {
        setStep("explainingPaper");
        session.update({ paper: { result: await explainSample(sample!, language, signal), language, turns: [] } });
        window.scrollTo(0, 0);
        return;
      }
      if (!jobId.current) {
        setStep("sendingPaper");
        jobId.current = await sendPaper(paper.file, signal);
      }
      setPages({ read: 0, total: 0 });
      setStep("readingPaper");
      await waitForPaper(jobId.current, signal, (read, total) => setPages({ read, total }));
      setStep("explainingPaper");
      const explained = await explainPaper(jobId.current, language, signal);
      session.update({ paper: { result: explained, language, turns: [] } });
      window.scrollTo(0, 0);
    } catch (cause) {
      if (signal.aborted) return;
      const code = toErrorCode(cause);
      if (code === "paper_unreadable") jobId.current = null;
      setError(code);
    } finally {
      setStep(null);
    }
  }

  if (step) {
    return (
      <section className="mt-16 text-center" role="status">
        <div className="mx-auto size-20 animate-spin rounded-full border-8 border-line border-t-leaf motion-reduce:animate-none" />
        <p className="mt-6 text-2xl font-bold">{t(step)}</p>
        {step === "readingPaper" && pages.total > 1 && (
          <p className="mt-2 text-xl tabular-nums" dir="ltr">
            {pages.read} / {pages.total}
          </p>
        )}
      </section>
    );
  }

  if (result && session.paper) {
    return (
      <PaperResult
        paper={result}
        written={session.paper.language}
        language={language}
        onAnother={startOver}
        // Only a paper that is still open here can be explained again.
        onExplainAgain={sample || jobId.current ? explain : undefined}
        error={error}
      />
    );
  }

  if (paper || sample) {
    const warning = paper?.problem && t(`photo_${paper.problem}`);
    return (
      <>
        <h1 className="mt-4 text-2xl font-bold">{t(sample && !paper ? NOTICE_TEXT[sample].title : "yourPaper")}</h1>
        {warning && (
          <div role="alert" className="mt-4 rounded-xl border-2 border-marigold bg-white p-4">
            <p className="mb-3 text-xl font-semibold">{warning}</p>
            <ListenButton text={warning} />
          </div>
        )}
        <ErrorMessage code={error ?? speech.error} />
        {!paper ? (
          <article lang="en" dir="ltr" className="mt-4 space-y-2 rounded-xl border border-line bg-white p-5 text-base break-words shadow-xs">
            <p lang={language} dir="auto" className="font-bold text-alert">
              {t("sampleLabel")}
            </p>
            {SAMPLE_NOTICES[sample!].map((line) => (
              <p key={line}>{line}</p>
            ))}
          </article>
        ) : paper.preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- a photo held in memory
          <img src={paper.preview} alt={t("yourPaper")} className="mt-4 max-h-[45dvh] w-full rounded-xl border-2 border-line bg-white object-contain" />
        ) : (
          <p className="mt-4 flex items-center gap-3 rounded-xl border-2 border-line bg-white p-4 text-xl break-all">
            <FileIcon size={32} />
            {paper.name}
          </p>
        )}
        <button type="button" onClick={explain} className="mt-5 min-h-16 w-full rounded-xl bg-leaf px-4 text-xl font-bold text-white active:bg-leaf-dark">
          {t("explainPaper")}
        </button>
        <button type="button" onClick={startOver} className="mt-3 min-h-14 w-full rounded-xl border-2 border-leaf bg-white text-lg font-bold text-leaf active:bg-counter">
          {t("takeAgain")}
        </button>
      </>
    );
  }

  return (
    <>
      <h1 className="mt-4 text-2xl font-bold">{t("paperTitle")}</h1>
      <p className="mt-2 text-xl">{t("paperIntro")}</p>
      <div className="mt-4">
        <ListenButton text={t("paperIntro")} />
      </div>
      <ErrorMessage code={error ?? speech.error} />
      <label className="mt-7 flex min-h-44 w-full cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl bg-leaf px-4 text-2xl font-bold text-white focus-within:outline-3 focus-within:outline-offset-3 focus-within:outline-marigold active:bg-leaf-dark">
        <CameraIcon size={64} />
        {t("takePhoto")}
        <input type="file" accept="image/*" capture="environment" onChange={choose} className="sr-only" />
      </label>
      <label className="mt-3 flex min-h-16 w-full cursor-pointer items-center justify-center gap-3 rounded-xl border-2 border-leaf bg-white px-4 text-lg font-bold text-leaf focus-within:outline-3 focus-within:outline-offset-3 focus-within:outline-marigold active:bg-counter">
        <FileIcon />
        {t("chooseFile")}
        <input type="file" accept="image/jpeg,image/png,application/pdf" onChange={choose} className="sr-only" />
      </label>
    </>
  );
}
