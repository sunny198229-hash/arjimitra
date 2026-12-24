"use client";

import { useRef, useState } from "react";
import { getLanguage, langTag, LANGUAGES, type LanguageCode } from "@/config/languages";
import { SpeakerIcon } from "./icons";
import { useLanguage } from "./LanguageProvider";

const QUICK: LanguageCode[] = ["en-IN", "hi-IN", "mr-IN", "hinglish"];
const PILL = "inline-flex min-h-11 items-center rounded-full border-2 border-leaf bg-white px-4 text-base font-bold text-leaf active:bg-counter aria-pressed:bg-leaf aria-pressed:text-white";

/** The usual languages in one tap, and all of them behind a button. */
export function LanguageBar() {
  const { t, language, chooseLanguage } = useLanguage();
  const [open, setOpen] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  const quick = QUICK.includes(language) ? QUICK : [language, ...QUICK];

  function hearName(code: LanguageCode) {
    audio.current?.pause();
    audio.current = new Audio(`/language-names/${code}.mp3`);
    audio.current.play().catch(() => {});
  }

  return (
    <section aria-label={t("chooseLanguage")} data-language-bar className="mt-4">
      <div className="flex flex-wrap gap-2">
        {quick.map((code) => (
          <button key={code} type="button" lang={langTag(code)} aria-pressed={language === code} onClick={() => void chooseLanguage(code)} className={PILL}>
            {getLanguage(code).nativeName}
          </button>
        ))}
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={PILL}>
          {t("moreLanguages")}
          <span aria-hidden="true" className={`ms-1 inline-block ${open ? "rotate-180" : ""}`}>
            ▾
          </span>
        </button>
      </div>
      {open && (
        <ul className="mt-3 grid grid-cols-1 gap-2 min-[360px]:grid-cols-2">
          {LANGUAGES.map(({ code, name, nativeName, dir, nameAudio }) => (
            <li key={code} className="flex overflow-hidden rounded-xl border border-line bg-white">
              <button
                type="button"
                aria-pressed={language === code}
                onClick={() => {
                  audio.current?.pause();
                  setOpen(false);
                  void chooseLanguage(code);
                }}
                className="min-h-12 min-w-0 flex-1 px-3 py-1 text-start active:bg-counter aria-pressed:bg-counter"
              >
                <span lang={langTag(code)} dir={dir} className="block leading-tight font-bold">
                  {nativeName}
                </span>
                {name !== nativeName && (
                  <span lang="en" className="block text-sm leading-tight text-muted">
                    {name}
                  </span>
                )}
              </button>
              {nameAudio && (
                <button type="button" onClick={() => hearName(code)} aria-label={`${t("listen")}: ${nativeName}`} className="flex w-11 shrink-0 items-center justify-center border-s border-line text-leaf active:bg-counter">
                  <SpeakerIcon size={20} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
