"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ErrorMessage } from "@/components/AppScreen";
import { Emoji } from "@/components/icons";
import { useLanguage } from "@/components/LanguageProvider";
import { ListenButton } from "@/components/ListenButton";
import { Samples } from "@/components/Samples";
import { useSession } from "@/components/SessionProvider";
import { useSpeech } from "@/components/SpeechProvider";
import { VoiceInput } from "@/components/VoiceInput";
import type { LanguageCode } from "@/config/languages";
import { chooseTask, toErrorCode } from "@/lib/browser-api";
import type { ErrorCode } from "@/lib/errors";

export function Home({ language }: { language: LanguageCode }) {
  const { t } = useLanguage();
  const { update } = useSession();
  const speech = useSpeech();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [unclear, setUnclear] = useState(false);
  const [error, setError] = useState<ErrorCode | null>(null);

  async function choose(text: string) {
    setBusy(true);
    try {
      const task = await chooseTask(text, language);
      if (task === "unclear") {
        setUnclear(true);
        speech.announce(t("homeUnclear"));
      } else {
        update({ letterStart: task === "letter" ? { paper: [], said: [{ question: "", answer: text }] } : null });
        router.push(task === "paper" ? "/understand" : `/${task}`);
        return;
      }
    } catch (cause) {
      setError(toErrorCode(cause));
    }
    setBusy(false);
  }

  const choices = [
    { href: "/understand", label: t("paperTitle"), emoji: "📄" },
    { href: "/form", label: t("formTitle"), emoji: "📝" },
    { href: "/letter", label: t("writeLetter"), emoji: "✉️" },
  ];

  // Someone who cannot read hears the choices too.
  const intro = [t("homeTitle"), t("homeIntro"), ...choices.map((choice) => choice.label)].join("\n");

  return (
    <>
      <h1 className="mt-4 text-2xl font-bold sm:text-3xl">{t("homeTitle")}</h1>
      <p className="mt-1 text-lg text-muted">{t("homeIntro")}</p>
      <section data-intake className="mt-4 rounded-2xl border border-line bg-white p-4 shadow-sm">
        <h2 className="mb-3 text-center text-lg font-bold">
          <Emoji>🎙️</Emoji> {t("speakOrType")}
        </h2>
        <VoiceInput
          compact
          language={language}
          busy={busy ? t("thinking") : null}
          onStart={() => {
            setError(null);
            setUnclear(false);
          }}
          onText={choose}
          onError={setError}
        />
        <ErrorMessage code={error ?? speech.error} />
        <div role="status">{unclear && <p className="mt-4 rounded-xl border-2 border-marigold bg-amber-50 p-4 text-lg font-semibold">{t("homeUnclear")}</p>}</div>
      </section>
      <ul className="mt-4 grid grid-cols-3 gap-2 sm:gap-3">
        {choices.map(({ href, label, emoji }) => (
          <li key={href}>
            <Link
              href={href}
              onClick={() => update({ letterStart: null })}
              className="flex h-full min-h-24 flex-col items-center justify-center gap-1 rounded-xl bg-leaf px-1 py-2 text-center text-sm leading-snug min-[390px]:px-2 min-[390px]:text-base font-bold break-words text-white shadow-sm hover:bg-leaf-dark active:bg-leaf-dark"
            >
              <span aria-hidden="true" className="text-3xl leading-tight">
                {emoji}
              </span>
              <span className="max-w-full">{label}</span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-4">
        <ListenButton text={intro} />
      </div>
      <Samples title="trySample" forms notices />
      <div className="mt-8 space-y-2 border-t border-line pt-4 text-base text-muted">
        <p data-privacy>
          <Emoji>🛡️</Emoji> {t("privacyLine")}
        </p>
        <p>{t("savedLocally")}</p>
      </div>
    </>
  );
}
