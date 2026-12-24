"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { ErrorMessage } from "@/components/AppScreen";
import { CameraCaptureModal } from "@/components/CameraCaptureModal";
import { CameraIcon, FileIcon } from "@/components/icons";
import { useLanguage } from "@/components/LanguageProvider";
import { ListenButton } from "@/components/ListenButton";
import { PaperResult } from "@/components/PaperResult";
import { NOTICE_TEXT } from "@/components/Samples";
import { useSession } from "@/components/SessionProvider";
import { useSpeech } from "@/components/SpeechProvider";
import { langTag, type LanguageCode } from "@/config/languages";
import { explainPaper, explainSample, sendPaper, toErrorCode, waitForPaper, type ExplainedPaper } from "@/lib/browser-api";
import type { ErrorCode } from "@/lib/errors";
import { preparePaper, type PreparedPaper } from "@/lib/prepare-paper";
import { isSampleNotice, SAMPLE_NOTICES, SAMPLE_TITLES } from "@/lib/samples";
import { savedWork, saveNew } from "@/lib/storage/browser-store";
import type { PaperData } from "@/lib/storage/session-store";

type Step = "sendingPaper" | "readingPaper" | "explainingPaper";

/** `savedId` is the paper to show. Without it, the screen asks for a new one. */
export function UnderstandPaper({ language, savedId }: { language: LanguageCode; savedId?: string }) {
  const { t } = useLanguage();
  const speech = useSpeech();
  const [paper, setPaper] = useState<PreparedPaper | null>(null);
  const session = useSession();
  const shown = savedId && session.paper?.id === savedId ? session.paper : null;
  const router = useRouter();
  const wanted = useSearchParams().get("sample");
  const sample = isSampleNotice(wanted) ? wanted : null;
  const [step, setStep] = useState<Step | null>(null);
  const [pages, setPages] = useState({ read: 0, total: 0 });
  const [error, setError] = useState<ErrorCode | null>(null);
  const [camera, setCamera] = useState(false);
  // Kept so that trying again after a dropped connection does not pay to read the paper twice.
  const jobId = useRef<string | null>(null);
  const leaving = useRef(new AbortController());

  useEffect(() => {
    leaving.current = new AbortController();
    return () => leaving.current.abort();
  }, []);
  // A reload, or a tap in the saved work, brings the paper back.
  const { update } = session;
  useEffect(() => {
    if (!savedId || shown) return;
    const found = savedWork().get(savedId);
    if (found?.data.mode !== "paper") return router.replace("/understand");
    const { explanation, lines, partial, turns, source } = found.data;
    update({ paper: { id: savedId, source, result: { explanation, lines, partial }, language: found.language, turns } });
  }, [savedId, shown, router, update]);
  useEffect(() => () => void (paper?.preview && URL.revokeObjectURL(paper.preview)), [paper]);

  function startOver() {
    speech.stop();
    jobId.current = null;
    setPaper(null);
    setError(null);
    if (sample || savedId) router.push("/understand");
    window.scrollTo(0, 0);
  }

  function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) void take(file);
  }

  async function take(file: File) {
    setCamera(false);
    startOver();
    try {
      setPaper(await preparePaper(file));
    } catch (cause) {
      setError(toErrorCode(cause));
    }
  }

  /** Shows an explanation at its own address, so that Back and reloading work. */
  function finish(result: ExplainedPaper, source: PaperData["source"]) {
    const title = sample ? SAMPLE_TITLES[sample] : (result.lines.find((line) => /\p{L}{3}/u.test(line)) ?? t("yourPaper")).slice(0, 80);
    const id = savedId ?? saveNew(title, language, { mode: "paper", source, ...result, turns: [] });
    const turns = shown?.turns ?? [];
    if (savedId) savedWork().save({ id, title: savedWork().get(id)?.title ?? title, language, data: { mode: "paper", source, ...result, turns } });
    session.update({ paper: { id, source, result, language, turns } });
    window.scrollTo(0, 0);
    if (savedId) setStep(null);
    else router.replace(`/understand/${id}`);
  }

  async function explain() {
    const from = shown?.source ?? (sample ? { sample } : null);
    speech.stop();
    setError(null);
    const { signal } = leaving.current;
    try {
      if (from && !paper) {
        setStep("explainingPaper");
        return finish("sample" in from ? await explainSample(from.sample, language, signal) : await explainPaper(from.jobId, language, signal), from);
      }
      if (!paper) return;
      if (!jobId.current) {
        setStep("sendingPaper");
        jobId.current = await sendPaper(paper.file, signal);
      }
      setPages({ read: 0, total: 0 });
      setStep("readingPaper");
      await waitForPaper(jobId.current, signal, (read, total) => setPages({ read, total }));
      setStep("explainingPaper");
      finish(await explainPaper(jobId.current, language, signal), { jobId: jobId.current });
    } catch (cause) {
      if (signal.aborted) return;
      const code = toErrorCode(cause);
      if (code === "paper_unreadable") jobId.current = null;
      setError(code);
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

  if (savedId) {
    return (
      shown && (
        <PaperResult key={shown.language} paper={shown.result} written={shown.language} language={language} onAnother={startOver} onExplainAgain={shown.source ? explain : undefined} error={error} />
      )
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
            <p lang={langTag(language)} dir="auto" className="font-bold text-alert">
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
      <button
        type="button"
        onClick={() => {
          speech.stop();
          setCamera(true);
        }}
        className="mt-7 flex min-h-44 w-full flex-col items-center justify-center gap-3 rounded-2xl bg-leaf px-4 text-2xl font-bold text-white active:bg-leaf-dark"
      >
        <CameraIcon size={64} />
        {t("takePhoto")}
      </button>
      {camera && <CameraCaptureModal onPhoto={(photo) => void take(photo)} onClose={() => setCamera(false)} />}
      <label className="mt-3 flex min-h-16 w-full cursor-pointer items-center justify-center gap-3 rounded-xl border-2 border-leaf bg-white px-4 text-lg font-bold text-leaf focus-within:outline-3 focus-within:outline-offset-3 focus-within:outline-marigold active:bg-counter">
        <FileIcon />
        {t("chooseFile")}
        <input type="file" accept="image/*,application/pdf" onChange={choose} className="sr-only" />
      </label>
    </>
  );
}
