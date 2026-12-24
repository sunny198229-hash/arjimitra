"use client";

import Link from "next/link";
import { useEffect, type ReactNode } from "react";
import { AppScreen } from "./AppScreen";
import { Emoji } from "./icons";
import { useLanguage, type MessageKey } from "./LanguageProvider";
import { ListenButton } from "./ListenButton";
import { TeamLinks } from "./TeamLinks";

type Section = {
  /** The part of the address after #, for links that lead straight here */
  id: string;
  emoji: string;
  title: MessageKey;
  text: MessageKey[];
  points?: [title: MessageKey, text: MessageKey][];
  after?: ReactNode;
};

const PRIVACY: Section[] = [
  { id: "sent", emoji: "📤", title: "privacySentTitle", text: ["privacySent"] },
  { id: "storage", emoji: "📱", title: "footLocal", text: ["privacyStorage"], after: <DeleteAllLink /> },
  { id: "demo-safety", emoji: "🔒", title: "demoSafety", text: ["privacyDemo", "privacyPhoto"] },
  {
    id: "honest-ai",
    emoji: "🤝",
    title: "honestPromise",
    text: ["honestSilence"],
    points: [
      ["footThree", "honestThree"],
      ["footQuotes", "honestQuotes"],
      ["footShield", "honestScam"],
    ],
  },
];
const TERMS: Section[] = [
  { id: "helper", emoji: "🏛️", title: "termsHelperTitle", text: ["termsHelper"] },
  { id: "check", emoji: "✍️", title: "termsCheckTitle", text: ["termsCheck"] },
  { id: "scams", emoji: "🚨", title: "termsScamTitle", text: ["termsScam"] },
  { id: "samples", emoji: "✨", title: "termsDemoTitle", text: ["termsDemo", "privacyDemo"] },
];
const PAGES = {
  privacy: { emoji: "🔒", title: "privacyPolicy", intro: "privacyIntro", sections: PRIVACY, other: ["/terms", "termsTitle"] },
  terms: { emoji: "📜", title: "termsTitle", intro: "termsIntro", sections: TERMS, other: ["/privacy", "privacyPolicy"] },
} as const satisfies Record<string, { emoji: string; title: MessageKey; intro: MessageKey; sections: Section[]; other: [string, MessageKey] }>;

const LINK = "inline-flex min-h-11 items-center gap-2 font-semibold text-leaf underline underline-offset-4";

function DeleteAllLink() {
  const { t } = useLanguage();
  return (
    <Link href="/history" className={LINK}>
      {t("deleteAll")}
    </Link>
  );
}

/** A page of plain promises, short enough to be read or heard. */
export function LegalPage({ page }: { page: keyof typeof PAGES }) {
  const { t, language } = useLanguage();
  const { emoji, title, intro, sections, other } = PAGES[page];

  // The text gets longer or shorter in another language, so the linked part is looked up again.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView();
  }, [language]);

  return (
    <AppScreen instant>
      {() => (
        <article className="break-words">
          <h1 className="mt-4 text-2xl font-bold">
            <Emoji>{emoji}</Emoji> {t(title)}
          </h1>
          <p className="mt-2 text-muted">{t(intro)}</p>
          {sections.map(({ id, emoji: sign, title: heading, text, points = [], after }) => (
            <section key={id} id={id} className="mt-5 scroll-mt-20 rounded-2xl border border-line bg-white p-5 shadow-sm">
              <h2 className="text-xl font-bold">
                <Emoji>{sign}</Emoji> {t(heading)}
              </h2>
              {text.map((key) => (
                <p key={key} className="mt-2">
                  {t(key)}
                </p>
              ))}
              {points.length > 0 && (
                <ul className="mt-3 space-y-3">
                  {points.map(([name, about]) => (
                    <li key={name} className="border-s-4 border-marigold ps-3">
                      <h3 className="font-bold">{t(name)}</h3>
                      <p>{t(about)}</p>
                    </li>
                  ))}
                </ul>
              )}
              {after}
              <div className="mt-3">
                <ListenButton text={[t(heading), ...text.map((key) => t(key)), ...points.flatMap(([name, about]) => [t(name), t(about)])].join("\n")} />
              </div>
            </section>
          ))}
          <section id="contact" className="mt-5 scroll-mt-20 rounded-2xl border border-line bg-white p-5 shadow-sm">
            <h2 className="mb-2 text-xl font-bold">
              <Emoji>✉️</Emoji> {t("contactTitle")}
            </h2>
            <TeamLinks linkClass={LINK} nameClass="font-bold" />
          </section>
          <p className="mt-5">
            <Link href={other[0]} className={LINK}>
              {t(other[1])}
            </Link>
          </p>
        </article>
      )}
    </AppScreen>
  );
}
