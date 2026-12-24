"use client";

import { useEffect, useRef, useState } from "react";
import { AppScreen, ErrorMessage } from "@/components/AppScreen";
import { useLanguage } from "@/components/LanguageProvider";
import { LetterResult, OfficeLanguage } from "@/components/LetterResult";
import { ListenButton } from "@/components/ListenButton";
import { useSession } from "@/components/SessionProvider";
import { useSpeech } from "@/components/SpeechProvider";
import { VoiceInput } from "@/components/VoiceInput";
import type { LanguageCode } from "@/config/languages";
import { planLetter, toErrorCode, writeLetter, type WrittenLetter } from "@/lib/browser-api";
import type { ErrorCode } from "@/lib/errors";
import { LETTER_FACTS, type LetterFact, type Said } from "@/lib/letter";

export default function LetterPage() {
  return <AppScreen>{(language) => <WriteLetter language={language} />}</AppScreen>;
}

type Step = "planningLetter" | "writingLetter";

function WriteLetter({ language }: { language: LanguageCode }) {
  const { t } = useLanguage();
  const speech = useSpeech();
  const { letterStart, update } = useSession();
  const [paper, setPaper] = useState(letterStart?.paper ?? []);
  const [said, setSaid] = useState<Said[]>(letterStart?.said ?? []);
  const [officeLanguage, setOfficeLanguage] = useState<LanguageCode>("en-IN");
  const [questions, setQuestions] = useState<LetterFact[]>([]);
  const [asked, setAsked] = useState(0);
  const [step, setStep] = useState<Step | null>(null);
  const [error, setError] = useState<ErrorCode | null>(null);
  const [written, setWritten] = useState<WrittenLetter | null>(null);
  // What failed, so that trying again does not need anything said again.
  const failed = useRef<(() => void) | null>(null);

  const opening = paper.length > 0 ? t("replyIntro") : t("letterIntro");
  const fact = questions[asked];
  const question = fact && t(`ask_${fact}`);

  async function run(next: Step, work: () => Promise<void>) {
    failed.current = null;
    setError(null);
    setStep(next);
    try {
      await work();
    } catch (cause) {
      failed.current = () => void run(next, work);
      setError(toErrorCode(cause));
    } finally {
      setStep(null);
      window.scrollTo(0, 0);
    }
  }

  function write(facts: Said[]) {
    return run("writingLetter", async () => {
      setWritten(await writeLetter({ paper, said: facts, language }, officeLanguage, null, true));
    });
  }

  function plan(facts: Said[]) {
    return run("planningLetter", async () => {
      const result = await planLetter({ paper, said: facts, language });
      // They only asked about the paper, so now ask what the reply should say.
      if (!result.purposeClear) speech.announce(opening);
      else if (result.missing[0]) {
        setAsked(0);
        setQuestions(result.missing);
        speech.announce(t(`ask_${result.missing[0]}`));
      } else await write(facts);
    });
  }

  function begin(text: string) {
    const facts = [...said, { question: "", answer: text }];
    setSaid(facts);
    void plan(facts);
  }

  function answer(text: string) {
    speech.stop();
    const facts = [...said, { question: LETTER_FACTS[fact!], answer: text }];
    const next = questions[asked + 1];
    setSaid(facts);
    if (next) {
      setAsked(asked + 1);
      window.scrollTo(0, 0);
      speech.announce(t(`ask_${next}`));
    } else {
      setQuestions([]);
      void write(facts);
    }
  }

  // Something was already said on another screen: start from it.
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (said.length > 0) void plan(said);
    else speech.announce(opening);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once, with what the screen opened with
  }, []);

  function startOver() {
    speech.stop();
    update({ letterStart: null });
    setPaper([]);
    setSaid([]);
    setQuestions([]);
    setError(null);
    setWritten(null);
    window.scrollTo(0, 0);
  }

  if (step) {
    return (
      <section className="mt-16 text-center" role="status">
        <div className="mx-auto size-20 animate-spin rounded-full border-8 border-line border-t-leaf motion-reduce:animate-none" />
        <p className="mt-6 text-2xl font-bold">{t(step)}</p>
      </section>
    );
  }

  if (written) {
    return (
      <LetterResult
        facts={{ paper, said, language }}
        written={written}
        officeLanguage={officeLanguage}
        onChange={(next, facts, office) => {
          setWritten(next);
          setSaid(facts);
          setOfficeLanguage(office);
        }}
        onAnother={startOver}
      />
    );
  }

  if (error && failed.current) {
    return (
      <>
        <ErrorMessage code={error} />
        <button type="button" onClick={failed.current} className="mt-5 min-h-16 w-full rounded-xl bg-leaf px-4 text-xl font-bold text-white active:bg-leaf-dark">
          {t("tryAgain")}
        </button>
      </>
    );
  }

  if (question) {
    return (
      <>
        <p className="mt-4 text-lg font-semibold text-muted">
          {t("question")}{" "}
          <span dir="ltr" className="tabular-nums">
            {asked + 1} / {questions.length}
          </span>
        </p>
        <h1 className="mt-1 text-2xl leading-relaxed font-bold">{question}</h1>
        <div className="mt-4 mb-6">
          <ListenButton text={question} />
        </div>
        <VoiceInput key={asked} language={language} busy={null} onStart={() => setError(null)} onText={answer} onError={setError} />
        <button type="button" onClick={() => answer("")} className="mt-3 min-h-14 w-full rounded-xl border-2 border-line bg-white text-lg font-bold text-muted active:bg-counter">
          {t("doNotKnow")}
        </button>
        <ErrorMessage code={error ?? speech.error} />
      </>
    );
  }

  return (
    <>
      <h1 className="mt-4 text-2xl font-bold">{t("writeLetter")}</h1>
      <p className="mt-2 text-xl">{opening}</p>
      <div className="mt-4 mb-6">
        <ListenButton text={opening} />
      </div>
      <VoiceInput language={language} busy={null} onStart={() => setError(null)} onText={begin} onError={setError} />
      <ErrorMessage code={error ?? speech.error} />
      <OfficeLanguage value={officeLanguage} onChange={setOfficeLanguage} />
    </>
  );
}
