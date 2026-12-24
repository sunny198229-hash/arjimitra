"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { LanguageCode } from "@/config/languages";
import { askAboutPaper, toErrorCode, type ExplainedPaper } from "@/lib/browser-api";
import { carriedFrom } from "@/lib/carried";
import type { ErrorCode } from "@/lib/errors";
import type { Fact, PaperAnswer } from "@/lib/paper";
import { splitSentences } from "@/lib/split-text";
import { savedWork } from "@/lib/storage/browser-store";
import { ErrorMessage } from "./AppScreen";
import { Emoji } from "./icons";
import { useLanguage, type MessageKey } from "./LanguageProvider";
import { ListenButton } from "./ListenButton";
import { useSession } from "./SessionProvider";
import { useSpeech } from "./SpeechProvider";
import { VoiceInput } from "./VoiceInput";

type Props = {
  paper: ExplainedPaper;
  /** The language the explanation is written in */
  written: LanguageCode;
  language: LanguageCode;
  onAnother: () => void;
  onExplainAgain?: () => void;
  error: ErrorCode | null;
};

export function PaperResult({ paper, written, language, onAnother, onExplainAgain, error: outerError }: Props) {
  const { t } = useLanguage();
  const speech = useSpeech();
  const { explanation: e, lines, partial } = paper;
  const session = useSession();
  const router = useRouter();
  const turns = session.paper?.turns ?? [];
  const [asking, setAsking] = useState<string | null>(null);
  const [error, setError] = useState<ErrorCode | null>(null);

  const spoken = useMemo(() => {
    const say = (key: MessageKey, text?: string) => `${t(key)}: ${text || t("notInPaper")}`;
    return [
      ...(e.scam.length ? [t("scamWarning"), ...e.scam.map((s) => t(`scam_${s.kind}`)), t("scamCheck")] : []),
      ...(partial ? [t("partialPaper")] : []),
      e.about,
      say("whoSent", e.sender?.text),
      say("whatTheyWant", e.wants.map((w) => w.text).join("\n")),
      say("lastDate", e.lastDate?.text),
      say("amount", e.amount?.text),
      ...(e.next.length ? [say("whatNext", e.next.join("\n"))] : []),
      ...(e.scam.length ? [] : [t("replyOffer")]),
    ].join("\n");
  }, [e, partial, t]);

  // Speak once by itself: many people using this cannot read the screen.
  const { announce: speak } = speech;
  const spokenOnce = useRef(false);
  useEffect(() => {
    if (spokenOnce.current) return;
    spokenOnce.current = true;
    speak(spoken);
  }, [speak, spoken]);

  function answerText(answer: PaperAnswer): string {
    const text = answer.inPaper ? answer.answer || answer.sources.join("\n") : `${t("notInPaper")}\n${answer.answer}`.trim();
    // Someone may only hear this answer, so it must not repeat a scammer's demand without the warning.
    return e.scam.length ? `${t("scamWarning")}\n${text}` : text;
  }

  async function ask(question: string) {
    setAsking(question);
    try {
      const history = turns.slice(-3).map(({ question, answer }) => ({ question, answer }));
      const answer = await askAboutPaper(lines, question, history, language);
      const next = [...turns, { question, ...answer }];
      if (session.paper) {
        const { id, source } = session.paper;
        session.update({ paper: { ...session.paper, turns: next } });
        savedWork().save({ id, title: savedWork().get(id)?.title ?? t("yourPaper"), language: written, data: { mode: "paper", source, ...paper, turns: next } });
      }
      speech.announce(answerText(answer));
    } catch (cause) {
      setError(toErrorCode(cause));
    } finally {
      setAsking(null);
    }
  }

  function writeReply() {
    speech.stop();
    // What they told us goes into the letter ("I have paid"). What they only asked does not ("When is the last date?").
    const said = turns
      .map((turn) => splitSentences(turn.question).filter((sentence) => !/[?\u061f]$/.test(sentence)).join(" "))
      .filter(Boolean)
      .map((answer) => ({ question: "Said while asking about the paper", answer }));
    session.update({ letterStart: { paper: lines, said: said.slice(-8), carried: carriedFrom(e, lines) } });
    router.push("/letter");
  }

  return (
    <>
      {e.scam.length > 0 && (
        <section role="alert" data-scam className="mt-4 rounded-xl border-2 border-alert bg-red-50 p-4">
          <h1 className="text-2xl font-bold text-alert">
            <Emoji>🛡️</Emoji> {t("scamWarning")}
          </h1>
          {e.scam.map(({ kind, source }) => (
            <div key={kind} className="mt-3">
              <p className="text-xl font-semibold">{t(`scam_${kind}`)}</p>
              <Source text={source} />
            </div>
          ))}
          <p className="mt-4 text-xl">{t("scamCheck")}</p>
        </section>
      )}

      <section className="mt-5">
        <h1 className="text-xl font-bold text-muted">{t("aboutPaper")}</h1>
        <p className="mt-1 text-2xl leading-relaxed">{e.about}</p>
        <div className="mt-4">
          <ListenButton text={spoken} />
        </div>
        {partial && <p className="mt-4 rounded-xl border-2 border-marigold bg-white p-4 font-semibold">{t("partialPaper")}</p>}
        {written !== language && onExplainAgain && (
          <button type="button" onClick={onExplainAgain} className="mt-4 min-h-14 w-full rounded-xl bg-leaf px-4 text-lg font-bold text-white active:bg-leaf-dark">
            {t("explainHere")}
          </button>
        )}
        <ErrorMessage code={outerError ?? speech.error} />
      </section>

      <dl className="mt-6 space-y-3">
        <Item label="lastDate" facts={[e.lastDate]} large />
        <Item label="amount" facts={[e.amount]} large />
        <Item label="whatTheyWant" facts={e.wants.length ? e.wants : [null]} />
        <Item label="whoSent" facts={[e.sender]} />
      </dl>

      <section className="mt-6">
        {e.next.length > 0 && (
          <>
            <h2 className="text-xl font-bold text-muted">{t("whatNext")}</h2>
            <ol className="mt-2 list-decimal space-y-2 ps-7 text-xl">
              {e.next.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </>
        )}
        <p className="mt-4 text-muted">{t("checkMistakes")}</p>
      </section>

      <section className="mt-8 border-t-2 border-line pt-6">
        <h2 className="mb-5 text-2xl font-bold">{t("askPaper")}</h2>
        {turns.map((turn, i) => (
          <article key={i} className="mb-5">
            <div className="ms-auto w-fit max-w-[85%] rounded-2xl rounded-ee-sm bg-leaf px-4 py-2 text-white">
              <h3 className="sr-only">{t("youSaid")}</h3>
              <p dir="auto" className="text-lg break-words">
                {turn.question}
              </p>
            </div>
            <div className="mt-3 rounded-2xl rounded-ss-sm border border-line bg-white p-4 shadow-sm">
              <h3 className="text-sm font-semibold text-muted">{t("answer")}</h3>
              <p className="mb-3 text-xl leading-relaxed whitespace-pre-line">{answerText(turn)}</p>
              {turn.sources.map((source) => (
                <Source key={source} text={source} />
              ))}
              <div className="mt-4">
                <ListenButton text={answerText(turn)} />
              </div>
            </div>
          </article>
        ))}
        {asking && (
          <p dir="auto" className="ms-auto mb-5 w-fit max-w-[85%] rounded-2xl rounded-ee-sm bg-leaf px-4 py-2 text-lg break-words text-white">
            {asking}
          </p>
        )}
        <VoiceInput
          language={language}
          busy={asking ? t("thinking") : null}
          onStart={() => setError(null)}
          onText={ask}
          onError={setError}
        />
        <ErrorMessage code={error} />
      </section>

      {/* Nobody should be helped to answer a likely scam. */}
      {e.scam.length === 0 && (
        <section className="mt-8 rounded-xl border-2 border-leaf bg-white p-4">
          <h2 className="text-2xl font-bold">{t("replyOffer")}</h2>
          <p className="mt-1 text-lg">{t("replyOfferNote")}</p>
          <button type="button" onClick={writeReply} className="mt-4 flex min-h-16 w-full items-center justify-center gap-3 rounded-xl bg-leaf px-4 text-xl font-bold text-white active:bg-leaf-dark">
            <Emoji>✉️</Emoji>
            {t("writeLetter")}
          </button>
        </section>
      )}

      <button type="button" onClick={onAnother} className="mt-8 min-h-14 w-full rounded-xl border-2 border-leaf bg-white text-lg font-bold text-leaf active:bg-counter">
        {t("anotherPaper")}
      </button>
    </>
  );
}

function Item({ label, facts, large }: { label: MessageKey; facts: (Fact | null)[]; large?: boolean }) {
  const { t } = useLanguage();
  return (
    <div className="rounded-xl border border-line bg-white p-4 shadow-sm">
      <dt className="font-semibold text-muted">{t(label)}</dt>
      {facts.map((fact, i) => (
        <dd key={i} className={i > 0 ? "mt-4 border-t-2 border-line pt-3" : undefined}>
          <p className={fact ? `font-bold ${large ? "text-3xl" : "text-xl"}` : "text-xl"}>{fact ? fact.text : t("notInPaper")}</p>
          {fact && <Source text={fact.source} />}
        </dd>
      ))}
    </div>
  );
}

/** The paper's own words, never translated. */
function Source({ text }: { text: string }) {
  const { t } = useLanguage();
  return (
    <figure className="mt-2 border-s-4 border-marigold ps-3">
      <figcaption className="text-base text-muted">{t("writtenInPaper")}</figcaption>
      <blockquote dir="auto" translate="no" className="text-lg break-words">
        {text}
      </blockquote>
    </figure>
  );
}
