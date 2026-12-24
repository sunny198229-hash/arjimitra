"use client";

import Link from "next/link";
import { getLanguage, isLanguageCode, LANGUAGES, langTag } from "@/config/languages";
import { DEMO_PROFILES } from "@/lib/demo-profiles";
import { AppMenu } from "./AppMenu";
import { ArrowIcon, PersonIcon } from "./icons";
import { useLanguage } from "./LanguageProvider";
import { useNavHistory } from "./NavHistoryProvider";
import { useSpeech } from "./SpeechProvider";
import { useSaved } from "./useSaved";

const ARROW = "flex h-11 w-11 items-center justify-center rounded-lg text-white hover:bg-white/15 active:bg-white/25 aria-disabled:cursor-not-allowed aria-disabled:opacity-35";

/** The same bar on every screen: menu, back and forward, language and profile. */
export function AppHeader() {
  const { t, language, chooseLanguage } = useLanguage();
  const speech = useSpeech();
  const { profile } = useSaved();
  const { canBack, canForward, back, forward } = useNavHistory();
  const name = profile ? DEMO_PROFILES[profile].name : t("guest");
  const arrows = [
    { label: t("back"), on: canBack, go: back, turn: "rotate-180 rtl:rotate-0" },
    { label: t("forward"), on: canForward, go: forward, turn: "rtl:rotate-180" },
  ];

  return (
    <header data-app-header className="no-print sticky top-0 z-30 flex h-14 items-center bg-leaf pe-1 text-base text-white sm:gap-1 sm:px-3">
      <AppMenu className="flex size-11 shrink-0 items-center justify-center rounded-lg hover:bg-white/15 active:bg-white/25" />
      <Link href="/" className="inline-flex min-h-11 shrink-0 items-center text-sm font-bold tracking-tight min-[390px]:text-base sm:text-xl">
        ArjiMitra
      </Link>
      <div data-nav-arrows className="ms-1 flex shrink-0 items-center rounded-lg bg-white/10 sm:ms-2">
        {arrows.map(({ label, on, go, turn }) => (
          <button
            key={label}
            type="button"
            aria-label={label}
            aria-disabled={!on}
            onClick={() => {
              if (!on) return;
              speech.stop();
              go();
            }}
            className={ARROW}
          >
            <span className={turn}>
              <ArrowIcon />
            </span>
          </button>
        ))}
      </div>
      <div className="ms-auto flex min-w-0 items-center gap-1 ps-1 sm:gap-3">
        <label
          data-language-pill
          className="relative flex h-11 min-w-12 items-center justify-center gap-0.5 rounded-full border border-white/30 bg-white/15 px-1 text-[11px] font-bold hover:bg-white/25 focus-within:outline-3 focus-within:outline-marigold min-[390px]:gap-1 min-[390px]:px-2 min-[390px]:text-xs sm:px-3 sm:text-base"
        >
          <span aria-hidden="true" className="hidden min-[360px]:inline">
            🌐
          </span>
          <span aria-hidden="true" lang={langTag(language)} className="min-w-0 truncate leading-tight">
            {getLanguage(language).nativeName}
            {language === "en-IN" && (
              <span lang="hi-IN">
                {" /"}
                <br className="min-[480px]:hidden" /> भाषा
              </span>
            )}
          </span>
          <span aria-hidden="true">▾</span>
          <select
            aria-label={t("changeLanguage")}
            value={language}
            onChange={(event) => isLanguageCode(event.target.value) && void chooseLanguage(event.target.value)}
            className="absolute -inset-px h-11 w-[calc(100%+2px)] cursor-pointer appearance-none bg-white text-base text-ink opacity-0"
          >
            {LANGUAGES.map(({ code, nativeName }) => (
              <option key={code} value={code}>
                {nativeName}
              </option>
            ))}
          </select>
        </label>
        <Link
          href="/login"
          data-profile-pill
          aria-label={`${name}. ${t("switchProfile")}`}
          className="flex size-11 shrink-0 items-center justify-center gap-2 rounded-full border border-white/60 text-sm font-bold sm:w-auto sm:max-w-48 sm:px-4"
        >
          <PersonIcon size={20} />
          <span translate={profile ? "no" : undefined} className="hidden truncate sm:inline">
            {name}
          </span>
        </Link>
      </div>
    </header>
  );
}
