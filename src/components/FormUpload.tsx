"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import type { LanguageCode } from "@/config/languages";
import { readForm, sendPaper, toErrorCode, waitForPaper } from "@/lib/browser-api";
import type { ErrorCode } from "@/lib/errors";
import type { FormDefinition } from "@/lib/forms";
import { preparePaper, type PreparedPaper } from "@/lib/prepare-paper";
import { ErrorMessage } from "./AppScreen";
import { CameraIcon, FileIcon } from "./icons";
import { useLanguage } from "./LanguageProvider";
import { useSettings } from "./SettingsProvider";

/** Reads a photo or PDF of a blank form and hands over the details it asks for. */
export function FormUpload({ language, onForm }: { language: LanguageCode; onForm: (form: FormDefinition) => void }) {
  const { t } = useLanguage();
  const { dataSaver } = useSettings();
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

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError(null);
    setPaper(null);
    jobId.current = null;
    try {
      setPaper(await preparePaper(file, dataSaver));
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
    <section className="mt-6">
      <h2 className="text-xl font-bold">{t("uploadForm")}</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {[
          { label: t("takePhoto"), Icon: CameraIcon, props: { accept: "image/*", capture: "environment" as const } },
          { label: t("chooseFile"), Icon: FileIcon, props: { accept: "image/jpeg,image/png,application/pdf" } },
        ].map(({ label, Icon, props }) => (
          <label key={label} className="flex min-h-16 cursor-pointer items-center justify-center gap-3 rounded-xl border-2 border-leaf bg-white px-3 text-lg font-bold text-leaf focus-within:outline-3 focus-within:outline-offset-3 focus-within:outline-marigold active:bg-counter">
            <Icon />
            {label}
            <input type="file" {...props} disabled={busy} onChange={choose} className="sr-only" />
          </label>
        ))}
      </div>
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
    </section>
  );
}
