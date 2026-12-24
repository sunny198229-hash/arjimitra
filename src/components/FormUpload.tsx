"use client";

import { useEffect, useRef, useState } from "react";
import type { LanguageCode } from "@/config/languages";
import { readForm, sendPaper, toErrorCode, waitForPaper } from "@/lib/browser-api";
import type { ErrorCode } from "@/lib/errors";
import type { FormDefinition } from "@/lib/forms";
import { preparePaper, type PreparedPaper } from "@/lib/prepare-paper";
import { ErrorMessage } from "./AppScreen";
import { useLanguage } from "./LanguageProvider";
import { PaperIntake } from "./PaperIntake";

/** Reads a photo or PDF of a blank form and hands over the details it asks for. */
export function FormUpload({ language, onForm }: { language: LanguageCode; onForm: (form: FormDefinition) => void }) {
  const { t } = useLanguage();
  const [paper, setPaper] = useState<PreparedPaper | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ErrorCode | null>(null);
  // Kept so that trying again does not pay to read the form twice.
  const jobId = useRef<string | null>(null);
  const leaving = useRef(new AbortController());

  useEffect(() => {
    leaving.current = new AbortController();
    return () => leaving.current.abort();
  }, []);
  useEffect(() => () => void (paper?.preview && URL.revokeObjectURL(paper.preview)), [paper]);

  async function take(file: File) {
    setError(null);
    setPaper(null);
    jobId.current = null;
    try {
      setPaper(await preparePaper(file));
    } catch (cause) {
      setError(toErrorCode(cause));
    }
  }

  async function read() {
    if (!paper) return;
    const { signal } = leaving.current;
    setBusy(true);
    setError(null);
    try {
      jobId.current ??= await sendPaper(paper.file, signal);
      await waitForPaper(jobId.current, signal, () => {});
      onForm(await readForm(jobId.current, language, signal));
    } catch (cause) {
      if (signal.aborted) return;
      setError(toErrorCode(cause));
    }
    setBusy(false);
  }

  return (
    <>
      <PaperIntake samples="forms" emoji="📝" title={t("ownForm")} note={t("ownFormNote")} busy={busy} onFile={(file) => void take(file)} />
      {paper && (
        <div className="mt-4 rounded-xl border border-line bg-white p-4">
          {paper.problem && <p className="mb-3 rounded-lg border-2 border-marigold p-3 font-semibold">{t(`photo_${paper.problem}`)}</p>}
          {paper.preview ? (
            // eslint-disable-next-line @next/next/no-img-element -- a photo held in memory
            <img src={paper.preview} alt={t("tabForm")} className="max-h-64 w-full object-contain" />
          ) : (
            <p className="break-all">{paper.name}</p>
          )}
          <button type="button" onClick={read} disabled={busy} className="mt-4 min-h-14 w-full rounded-xl bg-leaf px-4 text-xl font-bold text-white active:bg-leaf-dark disabled:bg-line disabled:text-muted">
            <span aria-live="polite">{t(busy ? "readingPaper" : "startForm")}</span>
          </button>
        </div>
      )}
      <ErrorMessage code={error} />
    </>
  );
}
