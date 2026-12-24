"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { getLanguage, isLanguageCode, LANGUAGES, type LanguageCode } from "@/config/languages";
import { letterPdf, toErrorCode, writeLetter, type LetterFacts, type WrittenLetter } from "@/lib/browser-api";
import type { ErrorCode } from "@/lib/errors";
import { blanksIn, letterText, type Letter, type Said } from "@/lib/letter";
import { ErrorMessage } from "./AppScreen";
import { CopyIcon, DownloadIcon, ShareIcon } from "./icons";
import { useLanguage } from "./LanguageProvider";
import { ListenButton } from "./ListenButton";
import { useSpeech } from "./SpeechProvider";
import { VoiceInput } from "./VoiceInput";

type Props = {
  facts: LetterFacts;
  /** The language the person's own copy was written in */
  ownLanguage: LanguageCode;
  written: WrittenLetter;
  officeLanguage: LanguageCode;
  onChange: (written: WrittenLetter, said: Said[], officeLanguage: LanguageCode) => void;
  onAnother: () => void;
};

const ACTION =
  "flex min-h-16 w-full items-center justify-center gap-3 rounded-xl border-2 border-leaf bg-white px-4 text-lg font-bold text-leaf active:bg-counter disabled:border-line disabled:text-muted";

export function LetterResult({ facts, ownLanguage, written, officeLanguage, onChange, onAnother }: Props) {
  const { t } = useLanguage();
  const speech = useSpeech();
  const { language, said } = facts;
  const { office, own } = written;
  const [busy, setBusy] = useState(false);
  const [makingPdf, setMakingPdf] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<ErrorCode | null>(null);
  const blanks = useMemo(() => blanksIn(own), [own]);

  // The address and date are not read out: what the letter says matters more.
  const spoken = useMemo(
    () => [t("letterMeaning"), own.subject, ...own.body, ...(blanks.length ? [t("letterBlanks"), ...blanks.map(plain)] : [])].join("\n"),
    [own, blanks, t],
  );

  const { announce: speak } = speech;
  const lastSpoken = useRef<string | null>(null);
  useEffect(() => {
    if (lastSpoken.current === spoken) return;
    lastSpoken.current = spoken;
    speak(spoken);
  }, [speak, spoken]);

  async function change(nextSaid: Said[], nextOffice: LanguageCode, rewrite: boolean) {
    setError(null);
    setBusy(true);
    try {
      onChange(await writeLetter({ ...facts, said: nextSaid }, nextOffice, written.letter, rewrite), nextSaid, nextOffice);
      setOwnWritten(language);
      if (rewrite) window.scrollTo(0, 0);
    } catch (cause) {
      setError(toErrorCode(cause));
    }
    setBusy(false);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(letterText(office));
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setError("service");
    }
  }

  async function download() {
    setError(null);
    setMakingPdf(true);
    try {
      const url = URL.createObjectURL(await letterPdf(office, officeLanguage));
      const link = document.createElement("a");
      link.href = url;
      link.download = "letter.pdf";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (cause) {
      setError(toErrorCode(cause));
    }
    setMakingPdf(false);
  }

  const [ownWritten, setOwnWritten] = useState(ownLanguage);
  const sameLanguage = officeLanguage === ownWritten;
  return (
    <>
      <h1 className="mt-4 text-2xl font-bold">{t(sameLanguage ? "yourLetter" : "letterMeaning")}</h1>
      <div className="my-4">
        <ListenButton text={spoken} />
      </div>
      <LetterView letter={own} language={ownWritten} />
      {ownWritten !== language && (
        <button type="button" disabled={busy} onClick={() => void change(said, officeLanguage, false)} className={`mt-3 ${ACTION}`}>
          {t("explainHere")}
        </button>
      )}
      {blanks.length > 0 && (
        <section className="mt-4 rounded-xl border-2 border-marigold bg-white p-4">
          <p className="text-xl font-semibold">{t("letterBlanks")}</p>
          <ul className="mt-2 list-disc space-y-1 ps-6 text-xl">
            {blanks.map((blank) => (
              <li key={blank}>{plain(blank)}</li>
            ))}
          </ul>
        </section>
      )}

      {!sameLanguage && (
        <section className="mt-8">
          <h2 className="mb-3 text-2xl font-bold">{t("letterForOffice")}</h2>
          <LetterView letter={office} language={officeLanguage} />
        </section>
      )}

      <p className="mt-5 text-lg font-semibold">{t("checkLetter")}</p>
      <div className="mt-4 space-y-3">
        <button
          type="button"
          onClick={download}
          disabled={makingPdf || busy}
          className="flex min-h-16 w-full items-center justify-center gap-3 rounded-xl bg-leaf px-4 text-xl font-bold text-white active:bg-leaf-dark disabled:bg-line disabled:text-muted"
        >
          <DownloadIcon />
          {t(makingPdf ? "makingPdf" : "downloadPdf")}
        </button>
        {/* Opens WhatsApp with the letter filled in. The person picks who gets it and sends it. */}
        <a href={`https://wa.me/?text=${encodeURIComponent(letterText(office))}`} target="_blank" rel="noreferrer" className={ACTION}>
          <ShareIcon />
          {t("shareWhatsApp")}
        </a>
        <button type="button" onClick={copy} className={ACTION}>
          <CopyIcon />
          <span aria-live="polite">{t(copied ? "copied" : "copyLetter")}</span>
        </button>
      </div>
      <OfficeLanguage value={officeLanguage} disabled={busy} onChange={(next) => void change(said, next, false)} />
      <ErrorMessage code={error ?? speech.error} />

      <section className="mt-8 border-t-2 border-line pt-6">
        <h2 className="mb-5 text-2xl font-bold">{t("changeLetter")}</h2>
        <VoiceInput
          language={language}
          busy={busy ? t("writingLetter") : null}
          onStart={() => setError(null)}
          onText={(text) => void change([...said.slice(-19), { question: "What to change or add in the letter", answer: text }], officeLanguage, true)}
          onError={setError}
        />
      </section>

      <button type="button" onClick={onAnother} className={`mt-8 ${ACTION}`}>
        {t("anotherLetter")}
      </button>
    </>
  );
}

const plain = (blank: string) => blank.replace(/[[\]]/g, "");

function LetterView({ letter, language }: { letter: Letter; language: LanguageCode }) {
  return (
    <article lang={language} dir={getLanguage(language).dir} className="rounded-xl border-2 border-line bg-white p-4 text-lg break-words whitespace-pre-line">
      {letterText(letter)
        .split(/(\[[^\]]+\])/)
        .map((part, i) => (i % 2 ? <mark key={i} className="bg-marigold px-1 font-semibold text-ink">{part}</mark> : part))}
    </article>
  );
}

export function OfficeLanguage({ value, onChange, disabled }: { value: LanguageCode; onChange: (code: LanguageCode) => void; disabled?: boolean }) {
  const { t } = useLanguage();
  return (
    <label className="mt-7 block font-semibold">
      {t("officeLanguage")}
      <select
        value={value}
        disabled={disabled}
        onChange={(event) => isLanguageCode(event.target.value) && onChange(event.target.value)}
        className="mt-2 block min-h-14 w-full rounded-xl border-2 border-line bg-white px-3 text-xl"
      >
        {LANGUAGES.map(({ code, nativeName }) => (
          <option key={code} value={code}>
            {nativeName}
          </option>
        ))}
      </select>
    </label>
  );
}
