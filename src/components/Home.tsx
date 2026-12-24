"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ErrorMessage } from "@/components/AppScreen";
import { FileIcon, FormIcon, PenIcon } from "@/components/icons";
import { LanguageBar } from "@/components/LanguageBar";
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
    { href: "/understand", label: t("paperTitle"), Icon: FileIcon },
    { href: "/form", label: t("formTitle"), Icon: FormIcon },
    { href: "/letter", label: t("writeLetter"), Icon: PenIcon },
  ];

  // Someone who cannot read hears the choices too.
  const intro = [t("homeTitle"), t("homeIntro"), ...choices.map((choice) => choice.label)].join("\n");

  return (
    <>
      <LanguageBar />
      <h1 className="mt-5 text-2xl font-bold">{t("homeTitle")}</h1>
      <p className="mt-2 text-xl">{t("homeIntro")}</p>
      <ul className="mt-4 grid grid-cols-3 gap-2">
        {choices.map(({ href, label, Icon }) => (
          <li key={href}>
            <Link
              href={href}
              onClick={() => update({ letterStart: null })}
              className="flex h-full min-h-24 flex-col items-center justify-center gap-1 rounded-xl bg-leaf p-2 text-center text-base leading-snug font-bold break-words text-white active:bg-leaf-dark"
            >
              <Icon size={30} />
              <span className="max-w-full">{label}</span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-4 mb-4">
        <ListenButton text={intro} />
      </div>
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
      <div role="status">{unclear && <p className="mt-6 rounded-xl border-2 border-marigold bg-white p-4 text-xl font-semibold">{t("homeUnclear")}</p>}</div>
      <Samples />
      <footer className="mt-8 space-y-2 border-t border-line pt-4 text-base text-muted">
        <p data-privacy>{t("privacyLine")}</p>
        <p>{t("savedLocally")}</p>
      </footer>
    </>
  );
}
