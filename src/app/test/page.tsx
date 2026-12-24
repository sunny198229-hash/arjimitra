"use client";

import { useState } from "react";
import { AppScreen, ErrorMessage } from "@/components/AppScreen";
import { useLanguage } from "@/components/LanguageProvider";
import { ListenButton } from "@/components/ListenButton";
import { useSpeech } from "@/components/SpeechProvider";
import { VoiceInput } from "@/components/VoiceInput";
import type { LanguageCode } from "@/config/languages";
import { getReply, toErrorCode } from "@/lib/browser-api";
import type { ErrorCode } from "@/lib/errors";

export default function TestPage() {
  return <AppScreen>{(language) => <VoiceTest language={language} />}</AppScreen>;
}

function VoiceTest({ language }: { language: LanguageCode }) {
  const { t } = useLanguage();
  const speech = useSpeech();
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState("");
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState<ErrorCode | null>(null);

  async function reply(text: string) {
    setSaid(text);
    setAnswer("");
    setBusy(true);
    try {
      const result = await getReply(text, language);
      setAnswer(result);
      speech.announce(result);
    } catch (cause) {
      setError(toErrorCode(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h1 className="mt-4 text-2xl font-bold">{t("testTitle")}</h1>
      <p className="mt-1 mb-7">{t("testIntro")}</p>
      <VoiceInput
        language={language}
        busy={busy ? t("thinking") : null}
        onStart={() => setError(null)}
        onText={reply}
        onError={setError}
      />
      <ErrorMessage code={error ?? speech.error} />
      {said && (
        <section className="mt-6">
          <h2 className="font-semibold text-muted">{t("youSaid")}</h2>
          <p dir="auto" className="text-xl break-words">
            {said}
          </p>
        </section>
      )}
      {answer && (
        <section className="mt-5 rounded-xl border-2 border-line bg-white p-4">
          <h2 className="font-semibold text-muted">{t("answer")}</h2>
          <p dir="auto" className="mb-4 text-2xl leading-relaxed break-words">
            {answer}
          </p>
          <ListenButton text={answer} />
        </section>
      )}
    </>
  );
}
