"use client";

import { useEffect, useRef, useState } from "react";
import { copyToClipboard, downloadFile, whatsAppUrl } from "@/lib/export";
import { CopyIcon, DownloadIcon, ShareIcon } from "./icons";
import { useLanguage } from "./LanguageProvider";
import { useToast } from "./ToastProvider";

type Done = "copied" | "pdf" | "text";
type Props = {
  /** Everything, for copying and for the text file */
  text: string;
  /** The short form for WhatsApp */
  message: string;
  /** Names of the files, without the ending */
  fileName: string;
  /** Makes the PDF. If it fails, the button calls `onPdfError`. */
  makePdf: () => Promise<Blob>;
  onPdfError: (cause: unknown) => void;
  withText?: boolean;
  disabled?: boolean;
};

const PLAIN =
  "flex min-h-14 w-full items-center justify-center gap-2 rounded-xl border-2 border-leaf bg-white px-3 text-lg font-bold text-leaf active:bg-counter disabled:border-line disabled:text-muted";
const DONE = "border-emerald-700 text-emerald-800";

/** Every way to take finished work out of the app. Each one says that it worked. */
export function ExportButtons({ text, message, fileName, makePdf, onPdfError, withText, disabled }: Props) {
  const { t } = useLanguage();
  const toast = useToast();
  const [done, setDone] = useState<Done | null>(null);
  const [makingPdf, setMakingPdf] = useState(false);
  const [failed, setFailed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  function finish(what: Done, words: string, ms: number) {
    clearTimeout(timer.current);
    setDone(what);
    toast(words);
    timer.current = setTimeout(() => setDone(null), ms);
  }

  async function copy() {
    const worked = await copyToClipboard(text);
    setFailed(!worked);
    if (worked) finish("copied", t("copiedToast"), 2500);
  }

  async function pdf() {
    setMakingPdf(true);
    try {
      downloadFile(await makePdf(), `${fileName}.pdf`);
      finish("pdf", t("pdfDownloaded"), 3000);
    } catch (cause) {
      onPdfError(cause);
    }
    setMakingPdf(false);
  }

  return (
    <div className="space-y-3">
      <button
        type="button"
        data-export="pdf"
        onClick={pdf}
        disabled={makingPdf || disabled}
        className={`flex min-h-16 w-full items-center justify-center gap-3 rounded-xl px-4 text-xl font-bold text-white disabled:bg-line disabled:text-muted ${done === "pdf" ? "bg-emerald-700" : "bg-leaf active:bg-leaf-dark"}`}
      >
        {done !== "pdf" && <DownloadIcon />}
        <span aria-live="polite">{makingPdf ? t("makingPdf") : done === "pdf" ? `✓ ${t("pdfDownloaded")}` : t("downloadPdf")}</span>
      </button>
      {withText && (
        <button
          type="button"
          data-export="text"
          onClick={() => {
            downloadFile(new Blob([text], { type: "text/plain;charset=utf-8" }), `${fileName}.txt`);
            finish("text", t("downloaded"), 2500);
          }}
          className={`${PLAIN} ${done === "text" ? DONE : ""}`}
        >
          {done !== "text" && <DownloadIcon />}
          {done === "text" ? `✓ ${t("downloaded")}` : t("downloadText")}
        </button>
      )}
      <button type="button" data-export="copy" onClick={copy} className={`${PLAIN} ${done === "copied" ? DONE : ""}`}>
        {done !== "copied" && <CopyIcon />}
        {done === "copied" ? `✓ ${t("copied")}` : t("copyLetter")}
      </button>
      <div role="alert">{failed && <p className="rounded-xl border-2 border-alert bg-white p-3 text-base font-semibold text-alert">{t("copyFailed")}</p>}</div>
      <div>
        {/* A plain link: browsers block a window that opens after waiting. The copy is a spare in case WhatsApp drops the text. */}
        <a
          href={whatsAppUrl(message)}
          target="_blank"
          rel="noopener noreferrer"
          data-export="whatsapp"
          onClick={() => void copyToClipboard(message).then((worked) => worked && toast(t("whatsAppToast")))}
          className={PLAIN}
        >
          <ShareIcon />
          {t("shareWhatsApp")}
        </a>
        <p className="mt-1 text-center text-sm text-muted">{t("whatsAppNote")}</p>
      </div>
    </div>
  );
}
