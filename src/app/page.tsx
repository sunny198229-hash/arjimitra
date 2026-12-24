"use client";

import { useRouter } from "next/navigation";
import { useRef } from "react";
import { GlobeIcon, SpeakerIcon } from "@/components/icons";
import { useLanguage } from "@/components/LanguageProvider";
import { LANGUAGES, type LanguageCode } from "@/config/languages";

export default function LanguagePage() {
  const router = useRouter();
  const { t, language, chooseLanguage } = useLanguage();
  const audio = useRef<HTMLAudioElement | null>(null);

  function hearName(code: LanguageCode) {
    audio.current?.pause();
    audio.current = new Audio(`/language-names/${code}.mp3`);
    audio.current.play().catch(() => {});
  }

  async function choose(code: LanguageCode) {
    audio.current?.pause();
    await chooseLanguage(code);
    router.push("/home");
  }

  return (
    <div className="mx-auto w-full max-w-md px-4 pt-5 pb-10">
      <p className="text-lg font-bold text-leaf">ArjiMitra</p>
      <h1 className="mt-3 flex items-center gap-3 text-2xl font-bold">
        <GlobeIcon size={30} />
        {t("chooseLanguage")}
      </h1>
      <ul className="mt-5 space-y-2">
        {LANGUAGES.map(({ code, name, nativeName, voice, dir }) => (
          <li key={code} className="flex overflow-hidden rounded-xl border-2 border-line bg-white">
            <button
              type="button"
              onClick={() => choose(code)}
              aria-current={language === code || undefined}
              className="flex min-h-16 min-w-0 flex-1 flex-wrap items-baseline gap-x-3 px-4 py-3 text-start active:bg-counter aria-[current]:bg-counter"
            >
              <span lang={code} dir={dir} className="text-2xl font-bold">
                {nativeName}
              </span>
              {name !== nativeName && <span lang="en">{name}</span>}
            </button>
            {voice && (
              <button
                type="button"
                onClick={() => hearName(code)}
                aria-label={`${t("listen")}: ${nativeName}`}
                className="flex min-w-24 flex-col items-center justify-center border-s-2 border-line px-2 text-base font-semibold text-leaf active:bg-counter"
              >
                <SpeakerIcon />
                {t("listen")}
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
