"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { LANGUAGES, langTag } from "@/config/languages";
import { useLanguage, type MessageKey } from "./LanguageProvider";
import { useSession } from "./SessionProvider";
import { TeamLinks } from "./TeamLinks";

type Item = readonly [href: string, label: MessageKey];

const PRODUCT: Item[] = [
  ["/understand", "paperTitle"],
  ["/form", "formTitle"],
  ["/letter", "writeLetter"],
  ["/history", "history"],
  ["/login", "profiles"],
];
const LEGAL: Item[] = [
  ["/privacy", "privacyPolicy"],
  ["/terms", "termsTitle"],
  ["/privacy#honest-ai", "honestPromise"],
  ["/privacy#demo-safety", "demoSafety"],
];
const SAMPLES: Item[] = [
  ["/form?sample=bank", "form_bank"],
  ["/form?sample=scholarship", "form_scholarship"],
  ["/form?sample=electricity", "form_electricity"],
  ["/understand?sample=water-bill", "sampleWater"],
  ["/understand?sample=scam-electricity", "sampleScam"],
];
const HONEST: Item[] = [
  ["/privacy#honest-ai", "footThree"],
  ["/privacy#honest-ai", "footQuotes"],
  ["/privacy#honest-ai", "footShield"],
  ["/privacy#storage", "footLocal"],
];

const LINK = "flex min-h-11 min-w-11 items-center gap-2 text-base leading-snug text-[#cbd5e1] transition-colors hover:text-[#fde68a]";

/** The end of every main screen: where everything is, who made it, and the promises. */
export function AppFooter() {
  const { t, language, chooseLanguage } = useLanguage();
  const { update } = useSession();
  // Letters of Indian scripts join up, so only English letters are spaced out.
  const spaced = language === "en-IN" || language === "hinglish";

  const column = (title: MessageKey, content: ReactNode, wide = false) => (
    <section className={`min-w-0 ${wide ? "max-lg:col-span-2" : ""}`}>
      <h2 className={`mb-1 font-semibold text-marigold/90 uppercase ${spaced ? "text-[11px] tracking-widest" : "text-sm"}`}>{t(title)}</h2>
      {content}
    </section>
  );
  const links = (items: Item[]) => (
    <ul>
      {items.map(([href, label]) => (
        <li key={label}>
          <Link
            href={href}
            onClick={() => {
              update({ letterStart: null });
              // Already here, so there is no new screen to start at its top.
              if (href === location.pathname + location.search) window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className={LINK}
          >
            {t(label)}
          </Link>
        </li>
      ))}
    </ul>
  );

  return (
    <footer data-footer className="no-print border-t border-marigold/30 bg-leaf pb-24 text-white md:pb-12">
      <div className="mx-auto max-w-6xl px-5 pt-12 wrap-anywhere">
        <div className="grid grid-cols-2 gap-x-6 gap-y-9 sm:gap-x-10 lg:grid-cols-5">
          <div className="col-span-2 min-w-0">
            <p translate="no" className="text-2xl font-bold tracking-tight">
              ArjiMitra
            </p>
            <p className={`mt-1 text-lg text-[#fde68a] ${spaced ? "italic" : ""}`}>{t("tagline")}</p>
            <p className="mt-3 max-w-sm text-base text-[#cbd5e1]">{t("mission")}</p>
          </div>
          {column("footProduct", links(PRODUCT))}
          {column("footLegal", links(LEGAL))}
          {column("footBuiltBy", <TeamLinks linkClass={LINK} nameClass="pt-1.5 font-semibold" />, true)}
        </div>
        <hr className="my-8 border-white/15" />
        <div className="grid grid-cols-2 gap-x-6 gap-y-9 sm:gap-x-10 lg:grid-cols-3">
          {column(
            "footLanguages",
            <ul data-footer-languages translate="no" className="grid grid-cols-2 gap-x-4">
              {LANGUAGES.map(({ code, nativeName }) => (
                <li key={code}>
                  <button
                    type="button"
                    lang={langTag(code)}
                    aria-pressed={code === language}
                    onClick={() => {
                      // The new texts first: a page that changes height would stop the scrolling half way.
                      void chooseLanguage(code).then(() => requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "smooth" })));
                    }}
                    className={`${LINK} w-full cursor-pointer text-start aria-pressed:font-bold aria-pressed:text-white`}
                  >
                    {nativeName}
                  </button>
                </li>
              ))}
            </ul>,
            true,
          )}
          {column("footSamples", links(SAMPLES))}
          {column("footHonest", links(HONEST))}
        </div>
        <div className="mt-8 flex flex-col gap-x-8 gap-y-1 border-t border-white/15 pt-4 text-sm text-[#cbd5e1] md:flex-row md:items-center md:justify-between">
          <p>
            <bdi translate="no">© 2026 ArjiMitra</bdi> · {t("builtFor")}
          </p>
          <div className="flex gap-6">
            <Link href="/privacy" className={LINK}>
              {t("privacyShort")}
            </Link>
            <Link href="/terms" className={LINK}>
              {t("termsShort")}
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
