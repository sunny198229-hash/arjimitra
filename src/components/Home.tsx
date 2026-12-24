"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ErrorMessage } from "@/components/AppScreen";
import { BottomNav } from "@/components/BottomNav";
import { ClockIcon, FileIcon, FormIcon, PenIcon } from "@/components/icons";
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

  const intro = `${t("homeTitle")}\n${t("homeIntro")}`;
  const choices = [
    { href: "/understand", label: t("paperTitle"), Icon: FileIcon },
    { href: "/form", label: t("formTitle"), Icon: FormIcon },
    { href: "/letter", label: t("writeLetter"), Icon: PenIcon },
  ];

  return (
    <>
      <h1 className="mt-4 text-2xl font-bold">{t("homeTitle")}</h1>
      <p className="mt-2 text-xl">{t("homeIntro")}</p>
      <div className="mt-4 mb-6">
        <ListenButton text={intro} />
      </div>
      <VoiceInput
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
      <ul className="mt-6 space-y-3">
        {choices.map(({ href, label, Icon }) => (
          <li key={href} className="flex items-center gap-2">
            <Link
              href={href}
              onClick={() => update({ letterStart: null })}
              className="flex min-h-20 min-w-0 flex-1 items-center gap-4 rounded-xl border-2 border-leaf bg-white px-5 text-xl font-bold text-leaf active:bg-counter"
            >
              <Icon size={36} />
              {label}
            </Link>
            <ListenButton text={label} />
          </li>
        ))}
      </ul>
      <Samples />
      <div className="mt-8 grid grid-cols-2 gap-3 pb-20 md:pb-0">
        <Link href="/history" className="flex min-h-14 items-center justify-center gap-2 rounded-xl border-2 border-leaf bg-white px-2 text-center font-bold text-leaf">
          <ClockIcon />
          {t("history")}
        </Link>
        <Link href="/login" className="flex min-h-14 items-center justify-center rounded-xl border-2 border-leaf bg-white px-2 text-center font-bold text-leaf">
          {t("profiles")}
        </Link>
      </div>
      <BottomNav />
    </>
  );
}
