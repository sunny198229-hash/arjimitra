"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import type { LanguageCode } from "@/config/languages";
import type { ErrorCode } from "@/lib/errors";
import { GlobeIcon } from "./icons";
import { useLanguage } from "./LanguageProvider";
import { ListenButton } from "./ListenButton";
import { SpeechProvider, useSpeech } from "./SpeechProvider";

// Change the number when the consent text changes, so people are asked again.
const CONSENT_KEY = "arjimitra.consent.2";

/** Every screen after the language picker: header, consent, then the screen itself. */
export function AppScreen({ children }: { children: (language: LanguageCode) => ReactNode }) {
  const router = useRouter();
  const { language, ready } = useLanguage();
  const [consent, setConsent] = useState<boolean | null>(null);

  useEffect(() => setConsent(sessionStorage.getItem(CONSENT_KEY) === "yes"), []);
  useEffect(() => {
    if (ready && !language) router.replace("/");
  }, [ready, language, router]);

  if (!language || consent === null) return null;
  return (
    <SpeechProvider key={language}>
      <Header />
      {consent ? (
        children(language)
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
  const { t } = useLanguage();
  return (
    <header className="flex flex-wrap items-center justify-between gap-2">
      <Link href="/home" className="inline-flex min-h-12 items-center text-lg font-bold text-leaf">
        ArjiMitra
      </Link>
      <Link href="/" className="inline-flex min-h-12 items-center gap-2 font-semibold text-leaf underline">
        <GlobeIcon />
        {t("changeLanguage")}
      </Link>
    </header>
  );
}

function Consent({ onAgree }: { onAgree: () => void }) {
  const { t } = useLanguage();
  const { stop, error } = useSpeech();
  return (
    <section className="mt-6">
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
