"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { isLanguageCode, LANGUAGES, type LanguageCode } from "@/config/languages";
import type { ErrorCode } from "@/lib/errors";
import { GlobeIcon } from "./icons";
import { useLanguage } from "./LanguageProvider";
import { ListenButton } from "./ListenButton";
import { useSettings } from "./SettingsProvider";
import { SpeechProvider, useSpeech } from "./SpeechProvider";

// Change the number when the consent text changes, so people are asked again.
const CONSENT_KEY = "arjimitra.consent.2";

const COLUMN = "mx-auto w-full max-w-md px-4 pt-1 pb-10";

/** Every screen after the language picker: header, consent, then the screen itself. */
export function AppScreen({ children, wide }: { children: (language: LanguageCode) => ReactNode; wide?: boolean }) {
  const router = useRouter();
  const { language, ready } = useLanguage();
  const [consent, setConsent] = useState<boolean | null>(null);

  useEffect(() => setConsent(sessionStorage.getItem(CONSENT_KEY) === "yes"), []);
  useEffect(() => {
    if (ready && !language) router.replace("/");
  }, [ready, language, router]);

  if (!language || consent === null) return null;
  return (
    <SpeechProvider>
      <Header />
      {consent && wide ? (
        children(language)
      ) : consent ? (
        <div className={COLUMN}>{children(language)}</div>
      ) : (
        <Consent
          onAgree={() => {
            sessionStorage.setItem(CONSENT_KEY, "yes");
            setConsent(true);
          }}
        />
      )}
    </SpeechProvider>
  );
}

function Header() {
  const { t, language, chooseLanguage } = useLanguage();
  const { dataSaver, setDataSaver } = useSettings();
  const router = useRouter();
  const home = usePathname() === "/";
  return (
    <header className="no-print flex h-14 items-center justify-between gap-2 bg-leaf px-3 text-base text-white">
      <div className="flex min-w-0 items-center gap-3">
        {!home && (
          <button type="button" onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))} className="min-h-12 shrink-0 font-semibold">
            <span aria-hidden="true" className="inline-block rtl:rotate-180">
              ←
            </span>{" "}
            {t("back")}
          </button>
        )}
        <Link href="/" className={`min-h-12 items-center text-lg font-bold ${home ? "inline-flex" : "hidden sm:inline-flex"}`}>
          ArjiMitra
        </Link>
      </div>
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          aria-pressed={dataSaver}
          aria-label={t("dataSaver")}
          title={t("dataSaver")}
          onClick={() => setDataSaver(!dataSaver)}
          className="min-h-10 shrink-0 rounded-full border border-white/70 px-3 text-sm font-bold aria-pressed:bg-marigold aria-pressed:text-ink"
        >
          2G{dataSaver && " ✓"}
        </button>
        <label className="flex min-w-0 items-center gap-1">
          <GlobeIcon />
          <span className="sr-only">{t("changeLanguage")}</span>
          <select
            value={language ?? ""}
            onChange={(event) => isLanguageCode(event.target.value) && void chooseLanguage(event.target.value)}
            className="min-h-10 min-w-0 rounded-lg bg-leaf font-semibold text-white"
          >
            {LANGUAGES.map(({ code, nativeName }) => (
              <option key={code} value={code}>
                {nativeName}
              </option>
            ))}
          </select>
        </label>
      </div>
    </header>
  );
}

function Consent({ onAgree }: { onAgree: () => void }) {
  const { t } = useLanguage();
  const { stop, error } = useSpeech();
  return (
    <section className={`${COLUMN} mt-6`}>
      <h1 className="text-2xl font-bold">{t("consentTitle")}</h1>
      <p className="mt-3 text-xl">{t("consentBody")}</p>
      <div className="mt-5">
        <ListenButton text={t("consentBody")} />
      </div>
      <ErrorMessage code={error} />
      <button
        type="button"
        onClick={() => {
          stop();
          onAgree();
        }}
        className="mt-8 min-h-16 w-full rounded-xl bg-leaf px-4 text-xl font-bold text-white active:bg-leaf-dark"
      >
        {t("consentAgree")}
      </button>
    </section>
  );
}

export function ErrorMessage({ code }: { code: ErrorCode | null }) {
  const { t } = useLanguage();
  return (
    <div role="alert">
      {code && <p className="mt-6 rounded-xl border-2 border-alert bg-white p-4 font-semibold text-alert">{t(`error_${code}`)}</p>}
    </div>
  );
}
