"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { isLanguageCode, LANGUAGES } from "@/config/languages";
import { DEMO_PROFILES } from "@/lib/demo-profiles";
import { AppMenu } from "./AppMenu";
import { GlobeIcon, PersonIcon } from "./icons";
import { useLanguage } from "./LanguageProvider";
import { useSpeech } from "./SpeechProvider";
import { useSaved } from "./useSaved";

const ROUND = "flex size-11 shrink-0 items-center justify-center rounded-full text-xl font-bold active:bg-white/20 aria-disabled:opacity-35";

/** The same bar on every screen: menu, back and forward, language and profile. */
export function AppHeader() {
  const { t, language, chooseLanguage } = useLanguage();
  const speech = useSpeech();
  const { profile } = useSaved();
  const router = useRouter();
  const path = usePathname();
  const can = useHistory(path);
  const name = profile ? DEMO_PROFILES[profile].name : t("guest");
  const canLeave = can.back || path !== "/";

  return (
    <header data-app-header className="no-print sticky top-0 z-30 flex h-14 items-center gap-0.5 bg-leaf px-1 text-base text-white sm:gap-2 sm:px-3">
      <AppMenu className={ROUND} />
      <button
        type="button"
        aria-label={t("back")}
        aria-disabled={!canLeave}
        onClick={() => {
          speech.stop();
          if (can.back) router.back();
          else if (canLeave) router.push("/");
        }}
        className={ROUND}
      >
        <span aria-hidden="true" className="rtl:rotate-180">
          ←
        </span>
      </button>
      <button
        type="button"
        aria-label={t("forward")}
        aria-disabled={!can.forward}
        onClick={() => {
          if (!can.forward) return;
          speech.stop();
          router.forward();
        }}
        className={ROUND}
      >
        <span aria-hidden="true" className="rtl:rotate-180">
          →
        </span>
      </button>
      <Link href="/" className="inline-flex min-h-11 shrink-0 items-center text-sm font-bold min-[360px]:text-base sm:text-lg">
        ArjiMitra
      </Link>
      <div className="ms-auto flex min-w-0 items-center gap-1 sm:gap-3">
        <label className="flex min-w-0 items-center gap-1">
          <span className="hidden sm:block">
            <GlobeIcon />
          </span>
          <select
            aria-label={t("changeLanguage")}
            value={language}
            onChange={(event) => isLanguageCode(event.target.value) && void chooseLanguage(event.target.value)}
            className="min-h-11 w-full max-w-28 min-w-0 rounded-lg bg-leaf text-sm font-semibold text-white sm:max-w-none sm:text-base"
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
          <span className="hidden truncate sm:inline">{name}</span>
        </Link>
      </div>
    </header>
  );
}

/** Whether there is a screen to go back or forward to. Browsers that cannot tell keep both buttons on. */
function useHistory(path: string) {
  const [can, setCan] = useState({ back: false, forward: false });
  useEffect(() => {
    const { navigation } = window as Window & { navigation?: EventTarget & { canGoBack: boolean; canGoForward: boolean } };
    const read = () => setCan(navigation ? { back: navigation.canGoBack, forward: navigation.canGoForward } : { back: history.length > 1, forward: true });
    read();
    navigation?.addEventListener("currententrychange", read);
    return () => navigation?.removeEventListener("currententrychange", read);
  }, [path]);
  return can;
}
