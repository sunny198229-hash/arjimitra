"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ErrorMessage } from "@/components/AppScreen";
import { CarriedCard } from "@/components/CarriedCard";
import { Emoji } from "@/components/icons";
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
import { savedWork, saveNew } from "@/lib/storage/browser-store";

type Step = "planningLetter" | "writingLetter";

/** `savedId` is the letter to show. Without it, the screen starts a new one. */
export function WriteLetter({ language, savedId }: { language: LanguageCode; savedId?: string }) {
  const { t } = useLanguage();
  const speech = useSpeech();
  const { letterStart, update } = useSession();
  const router = useRouter();
  const [saved] = useState(() => {
    const found = savedId ? savedWork().get(savedId) : null;
    return found?.data.mode === "letter" ? { title: found.title, language: found.language, data: found.data } : null;
  });
  const [carried, setCarried] = useState(saved ? undefined : letterStart?.carried);
  const [paper, setPaper] = useState(saved?.data.paper ?? letterStart?.paper ?? []);
  const [said, setSaid] = useState<Said[]>(saved?.data.said ?? letterStart?.said ?? []);
  const [officeLanguage, setOfficeLanguage] = useState<LanguageCode>(saved?.data.officeLanguage ?? "en-IN");
  const [questions, setQuestions] = useState<LetterFact[]>([]);
  const [asked, setAsked] = useState(0);
  const [step, setStep] = useState<Step | null>(null);
  const [error, setError] = useState<ErrorCode | null>(null);
  const [written, setWritten] = useState<WrittenLetter | null>(saved?.data.written ?? null);
  // What failed, so that trying again does not need anything said again.
  const [retry, setRetry] = useState<(() => void) | null>(null);

  const opening = paper.length > 0 ? t("replyIntro") : t("letterIntro");
  const fact = questions[asked];
  const question = fact && t(`ask_${fact}`);

  async function run(next: Step, work: () => Promise<void>) {
    setRetry(null);
    setError(null);
    setStep(next);
    try {
      await work();
    } catch (cause) {
      setRetry(() => () => void run(next, work));
      setError(toErrorCode(cause));
    } finally {
      setStep(null);
      window.scrollTo(0, 0);
    }
  }

  function write(facts: Said[]) {
    return run("writingLetter", async () => {
      const letter = await writeLetter({ paper, said: facts, language }, officeLanguage, null, true);
      const id = saveNew(letter.letter.subject.slice(0, 80), language, { mode: "letter", paper, said: facts, officeLanguage, written: letter });
      update({ letterStart: null });
      router.replace(`/letter/${id}`);
      // The letter opens at its own address. Until then the screen stays busy.
      await new Promise((resolve) => setTimeout(resolve, 3000));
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
    if (savedId) return saved ? undefined : router.replace("/letter");
    if (said.length > 0) void plan(said);
    else speech.announce(opening);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once, with what the screen opened with
  }, []);

  /** Keeps nothing from the paper, for a letter about something else. */
  function startBlank() {
    speech.stop();
    update({ letterStart: null });
    setCarried(undefined);
    setPaper([]);
    setSaid([]);
    setQuestions([]);
    setAsked(0);
    setRetry(null);
    setError(null);
  }

  const card = carried && <CarriedCard facts={carried} onClear={step ? undefined : startBlank} />;

  function startOver() {
    speech.stop();
    update({ letterStart: null });
    router.push("/letter");
  }

  if (step) {
    return (
      <>
        {card}
        <section className="mt-16 text-center" role="status">
          <div className="mx-auto size-20 animate-spin rounded-full border-8 border-line border-t-leaf motion-reduce:animate-none" />
          <p className="mt-6 text-2xl font-bold">{t(step)}</p>
        </section>
      </>
    );
  }

  if (savedId && !written) return null;

  if (written) {
    return (
      <LetterResult
        facts={{ paper, said, language }}
        ownLanguage={saved?.language ?? language}
        written={written}
        officeLanguage={officeLanguage}
        onChange={(next, facts, office) => {
          setWritten(next);
          setSaid(facts);
          setOfficeLanguage(office);
          if (savedId) savedWork().save({ id: savedId, title: savedWork().get(savedId)?.title ?? next.letter.subject.slice(0, 80), language, data: { mode: "letter", paper, said: facts, officeLanguage: office, written: next } });
        }}
        onAnother={startOver}
      />
    );
  }

  if (error && retry) {
    return (
      <>
        {card}
        <ErrorMessage code={error} />
        <button type="button" onClick={retry} className="mt-5 min-h-16 w-full rounded-xl bg-leaf px-4 text-xl font-bold text-white active:bg-leaf-dark">
          {t("tryAgain")}
        </button>
      </>
    );
  }

  if (question) {
    return (
      <>
        {card}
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
      {card}
      <h1 className="mt-4 text-2xl font-bold">
        <Emoji>✉️</Emoji> {t("writeLetter")}
      </h1>
      <section data-intake className="mt-4 rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-6">
        <h2 className="text-xl font-bold">
          <Emoji>🎙️</Emoji> {t("tellLetter")}
        </h2>
        <p className="mt-1 mb-4 text-lg text-muted">{opening}</p>
        <VoiceInput compact language={language} busy={null} onStart={() => setError(null)} onText={begin} onError={setError} />
        <ErrorMessage code={error ?? speech.error} />
      </section>
      <div className="mt-4">
        <ListenButton text={opening} />
      </div>
      <OfficeLanguage value={officeLanguage} onChange={setOfficeLanguage} />
    </>
  );
}
