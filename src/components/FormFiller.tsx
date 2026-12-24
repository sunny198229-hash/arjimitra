"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { getLanguage, type LanguageCode } from "@/config/languages";
import { askAboutPaper, formPdf, toErrorCode } from "@/lib/browser-api";
import type { ErrorCode } from "@/lib/errors";
import { cleanAnswer, formProgress, readConfirmation, type FormField, type FormProblem } from "@/lib/form-values";
import { formMessage } from "@/lib/export";
import { formText, isSampleForm } from "@/lib/forms";
import type { PaperAnswer } from "@/lib/paper";
import { savedWork } from "@/lib/storage/browser-store";
import type { FormData, SavedSession } from "@/lib/storage/session-store";
import { ErrorMessage } from "./AppScreen";
import { ExportButtons } from "./ExportButtons";
import { FormSheet } from "./FormSheet";
import { Emoji, HelpIcon } from "./icons";
import { useLanguage, type MessageKey } from "./LanguageProvider";
import { ListenButton } from "./ListenButton";
import { PendingBadge } from "./PendingBadge";
import { useSession } from "./SessionProvider";
import { useSpeech } from "./SpeechProvider";
import { VoiceInput } from "./VoiceInput";

const OPTION_TEXT: Record<string, MessageKey> = {
  Male: "option_male",
  Female: "option_female",
  Other: "option_other",
  "Below Rs. 1 lakh": "option_income1",
  "Rs. 1 lakh to 2.5 lakh": "option_income2",
  "Rs. 2.5 lakh to 8 lakh": "option_income3",
  "Above Rs. 8 lakh": "option_income4",
  "Single Phase": "option_single",
  "Three Phase": "option_three",
  Owner: "option_owner",
  Tenant: "option_tenant",
};

const PLAIN = "flex min-h-14 w-full items-center justify-center gap-2 rounded-xl border-2 border-leaf bg-white px-3 text-lg font-bold text-leaf active:bg-counter disabled:border-line disabled:text-muted";

type Turn = PaperAnswer & { question: string };

export function FormFiller({ saved, language }: { saved: SavedSession<FormData>; language: LanguageCode }) {
  const { t } = useLanguage();
  const speech = useSpeech();
  const router = useRouter();
  const params = useSearchParams();
  const session = useSession();
  const [data, setData] = useState(saved.data);
  const [draft, setDraft] = useState<{ value: string; masked: boolean } | null>(null);
  const [problem, setProblem] = useState<FormProblem | null>(null);
  const [error, setError] = useState<ErrorCode | null>(null);
  const [flash, setFlash] = useState<{ id: string; turn: number } | null>(null);
  /** Which short thank-you shows. Kept as a number, so that it follows a change of language. */
  const [ack, setAck] = useState<1 | 2 | 3 | null>(null);
  const [asking, setAsking] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);

  const { form, values, visited } = data;
  const total = form.fields.length;
  // One step after the last field is the summary.
  const asked = Number(params.get("step") ?? data.step);
  const step = Number.isInteger(asked) ? Math.min(Math.max(asked, 1), total + 1) : 1;
  const tab = params.get("tab") === "form" ? "form" : "clerk";
  const field = form.fields[step - 1] ?? null;
  const progress = formProgress(form.fields, values, visited);

  const labelOf = (f: FormField) => (data.sample ? t(`field_${f.id}` as MessageKey) : (f.own?.[language] ?? f.label));
  const optionText = (value: string) => (OPTION_TEXT[value] ? t(OPTION_TEXT[value]) : value);
  const subtitle = isSampleForm(data.sample) ? t(`form_${data.sample}`) : "";

  const url = (nextStep: number, nextTab: string) => `?step=${nextStep}&tab=${nextTab}`;

  function store(next: FormData) {
    setData(next);
    if (!savedWork().save({ id: saved.id, title: saved.title, language, data: next })) setError("service");
  }

  useEffect(() => {
    if (!ack) return;
    const timer = setTimeout(() => setAck(null), 2200);
    return () => clearTimeout(timer);
  }, [ack, step]);

  function go(nextStep: number, change: Partial<FormData> = {}) {
    speech.stop();
    setAck(null);
    setDraft(null);
    setProblem(null);
    setError(null);
    setAsking(false);
    store({ ...data, ...change, step: nextStep });
    router.push(url(nextStep, "clerk"), { scroll: false });
  }

  /** The next field nobody has answered or skipped, or the summary. */
  function after(index: number, seen: string[], filled: FormData["values"]): number {
    const open = (f: FormField) => !filled[f.id] && !seen.includes(f.id);
    const later = form.fields.findIndex((f, i) => i > index && open(f));
    const found = later >= 0 ? later : form.fields.findIndex(open);
    return found >= 0 ? found + 1 : total + 1;
  }

  const questionFor = (f: FormField) => (data.sample ? t(`q_${f.id}` as MessageKey) : t("q_custom").replace("{label}", labelOf(f)));
  const question = field && questionFor(field);
  const confirming = field && draft && `${labelOf(field)}: ${optionText(draft.value)}. ${t("isCorrect")}`;

  // Read each question aloud once: many people using this cannot read the screen.
  const { announce: speak } = speech;
  const spoken = useRef<string | null>(null);
  const thanks = useRef<string | null>(null);
  useEffect(() => {
    const text = question ?? null;
    if (!text || spoken.current === text) return;
    spoken.current = text;
    speak(thanks.current ? `${thanks.current} ${text}` : text);
    thanks.current = null;
  }, [question, speak]);

  function answer(text: string) {
    if (!field) return;
    if (draft) {
      const reply = readConfirmation(text);
      if (reply === "yes") return confirm();
      if (reply === "no") return change();
    }
    const named = field.options ? { ...field, options: field.options.map((o) => ({ ...o, also: [...(o.also ?? []), optionText(o.value)] })) } : field;
    const cleaned = cleanAnswer(named, text);
    if ("problem" in cleaned) {
      setDraft(null);
      setProblem(cleaned.problem);
      speech.announce(t(`form_problem_${cleaned.problem}`));
    } else {
      setProblem(null);
      setDraft(cleaned);
      speech.announce(`${labelOf(field)}: ${optionText(cleaned.value)}. ${t("isCorrect")}`);
    }
  }

  function confirm() {
    if (!field || !draft) return;
    const filled = { ...values, [field.id]: draft.value };
    const seen = [...new Set([...visited, field.id])];
    // A different short thank-you each time, so that it does not sound like a machine.
    const nextAck = ((Object.keys(filled).length % 3) + 1) as 1 | 2 | 3;
    thanks.current = t(`ack_${nextAck}`);
    setFlash({ id: field.id, turn: Date.now() });
    go(after(step - 1, seen, filled), { values: filled, visited: seen });
    setAck(nextAck);
  }

  function change() {
    speech.stop();
    setDraft(null);
    setProblem(null);
    if (question) speech.announce(question);
  }

  function skip() {
    if (!field) return;
    const seen = [...new Set([...visited, field.id])];
    go(after(step - 1, seen, values), { visited: seen });
  }

  async function ask(text: string) {
    setThinking(true);
    setError(null);
    try {
      const history = turns.slice(-3).map(({ question, answer }) => ({ question, answer }));
      const reply = await askAboutPaper(form.lines, text, history, language);
      setTurns([...turns, { question: text, ...reply }]);
      speech.announce(answerText(reply));
    } catch (cause) {
      setError(toErrorCode(cause));
    }
    setThinking(false);
  }

  const answerText = (reply: PaperAnswer) => (reply.inPaper ? reply.answer || reply.sources.join("\n") : `${t("notInForm")}\n${reply.answer}`.trim());

  function makePdf() {
    setError(null);
    const own = language !== "en-IN";
    const rows = form.fields.map((f) => ({ label: f.label, own: own ? labelOf(f) : "", value: values[f.id] ?? "" }));
    return formPdf({ office: form.office, title: form.title, subtitle: own ? subtitle : "", rtl: getLanguage(language).dir === "rtl", rows, attachments: form.attachments, byHand: form.byHand });
  }

  function coverLetter() {
    speech.stop();
    const filled = form.fields.filter((f) => values[f.id]).map((f) => `${f.label}: ${values[f.id]}`);
    session.update({ letterStart: { paper: [form.office, form.title, ...filled], said: [{ question: "", answer: "Write a short cover letter to submit my filled form to this office." }] } });
    router.push("/letter");
  }

  const listenTo = asking ? null : (confirming ?? question);
  // On phones: the last answer as it now stands on the form.
  const mini = form.fields.find((f) => f.id === flash?.id) ?? field;

  return (
    <div className="wrap-anywhere lg:grid lg:h-[calc(100dvh-3.5rem)] lg:grid-cols-[46fr_54fr]">
      <nav className="no-print sticky top-14 z-10 grid grid-cols-2 gap-1 border-b border-line bg-counter p-2 lg:hidden">
        {(["clerk", "form"] as const).map((name) => (
          <button
            key={name}
            type="button"
            aria-current={tab === name || undefined}
            onClick={() => router.replace(url(step, name), { scroll: false })}
            className="min-h-12 rounded-lg px-2 text-base font-bold text-leaf aria-[current]:bg-leaf aria-[current]:text-white"
          >
            {t(name === "clerk" ? "tabClerk" : "tabForm")}
            {name === "clerk" ? ` (${progress.filled}/${total})` : flash && <span key={flash.turn} className="tab-pulse ms-2 inline-block size-3 rounded-full bg-marigold" />}
          </button>
        ))}
      </nav>

      <section className={`no-print bg-counter px-4 pt-4 pb-20 lg:block lg:overflow-y-auto lg:px-8 lg:pb-10 ${tab === "clerk" ? "" : "hidden"}`}>
        <div className="mx-auto max-w-lg">
          <div className="flex items-center justify-between gap-1 text-sm min-[360px]:text-base sm:gap-2 sm:text-lg">
            <button type="button" disabled={step === 1} onClick={() => go(step - 1)} className="min-h-12 min-w-14 rounded-lg px-1 font-bold text-leaf disabled:text-stone-400 sm:px-2">
              <span aria-hidden="true" className="rtl:hidden">← </span>
              {t("previous")}
            </button>
            <p className="text-center font-bold tabular-nums" data-progress={progress.state}>
              <span dir="ltr">
                {progress.filled} / {total}
              </span>{" "}
              {t("filled")}
            </p>
            <button type="button" disabled={step === total + 1} onClick={() => go(step + 1)} className="min-h-12 min-w-14 rounded-lg px-1 font-bold text-leaf disabled:text-stone-400 sm:px-2">
              {t("next")}
              <span aria-hidden="true" className="rtl:hidden"> →</span>
            </button>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-line">
            <div className="h-full rounded-full bg-gradient-to-r from-marigold to-emerald-600 transition-all duration-500 ease-out" style={{ width: `${(progress.filled / total) * 100}%` }} />
          </div>

          {asking ? (
            <section className="mt-5">
              <h1 className="text-2xl font-bold">{t("askForm")}</h1>
              {turns.map((turn, i) => (
                <article key={i} className="mt-4 rounded-xl border border-line bg-white p-4 shadow-sm">
                  <p dir="auto" className="ms-auto w-fit max-w-[85%] rounded-2xl rounded-ee-sm bg-leaf px-4 py-2 break-words text-white">
                    {turn.question}
                  </p>
                  <p className="mt-3 text-xl whitespace-pre-line">{answerText(turn)}</p>
                  {turn.sources.map((source) => (
                    <blockquote key={source} dir="auto" className="mt-2 border-s-4 border-marigold ps-3">
                      {source}
                    </blockquote>
                  ))}
                  <div className="mt-3">
                    <ListenButton text={answerText(turn)} />
                  </div>
                </article>
              ))}
              <div className="mt-5">
                <VoiceInput compact language={language} busy={thinking ? t("thinking") : null} onStart={() => setError(null)} onText={ask} onError={setError} />
              </div>
              <button
                type="button"
                onClick={() => {
                  speech.stop();
                  setAsking(false);
                }}
                className={`mt-4 ${PLAIN}`}
              >
                {t("resumeForm")}
              </button>
            </section>
          ) : field ? (
            <section className="mt-5">
              {step === 1 && !values[field.id] && data.sample && <p className="mb-4 rounded-xl border border-amber-500 bg-amber-50 p-3 text-base text-amber-700">{t("formDemoNote")}</p>}
              {ack && !draft && !problem && (
                <p data-thanks className="ink-settle text-base font-semibold text-emerald-700">
                  ✓ {t(`ack_${ack}`)}
                </p>
              )}
              <h1 data-question={field.id} className="text-xl leading-snug font-bold sm:text-2xl">
                {question}
              </h1>
              <p className="mt-1 text-base text-muted">
                {labelOf(field)} {field.optional && <span className="rounded-full border border-line bg-white px-2 text-sm">{t("optional")}</span>}
              </p>
              <div className="mt-2">{listenTo && <ListenButton text={listenTo} />}</div>
              <div role="status">
                {problem && <p className="mt-4 rounded-xl border-2 border-alert bg-white p-4 text-lg font-semibold text-alert">{t(`form_problem_${problem}`)}</p>}
                {draft && (
                  <div className="mt-4 rounded-xl border-2 border-leaf bg-white p-4" data-confirm>
                    <p dir="auto" translate="no" className="text-2xl font-bold break-words">
                      {optionText(draft.value)}
                    </p>
                    {draft.masked && <p className="mt-2 text-base">{t("maskedNote")}</p>}
                    <p className="mt-1 text-lg">{t("isCorrect")}</p>
                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      <button type="button" onClick={confirm} className="min-h-14 rounded-xl bg-emerald-700 px-3 text-lg font-bold text-white active:bg-emerald-800">
                        ✓ {t("yesCorrect")}
                      </button>
                      <button type="button" onClick={change} className={PLAIN}>
                        ✕ {t("noChange")}
                      </button>
                    </div>
                  </div>
                )}
              </div>
              {field.options && !draft && (
                <ul className="mt-4 grid grid-cols-2 gap-2">
                  {field.options.map(({ value }) => (
                    <li key={value}>
                      <button type="button" onClick={() => answer(value)} className={`h-full ${PLAIN}`}>
                        {optionText(value)}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-4">
                <VoiceInput key={step} compact language={language} busy={null} onStart={() => setError(null)} onText={answer} onError={setError} />
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button type="button" onClick={skip} className={PLAIN}>
                  {t("skip")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    speech.stop();
                    setAsking(true);
                  }}
                  className={PLAIN}
                >
                  <HelpIcon size={16} />
                  {t("askForm")}
                </button>
              </div>
            </section>
          ) : (
            <section className="mt-6">
              {progress.state === "complete" ? (
                <h1 className="rounded-xl border-2 border-emerald-700 bg-white p-4 text-2xl font-bold text-emerald-700">✓ {t("allComplete")}</h1>
              ) : (
                <div className="rounded-xl border-2 border-amber-500 bg-amber-50 p-4" data-pending>
                  <h1 className="text-2xl font-bold text-amber-700">⚠ {t("stillMissing")}</h1>
                  <div className="mt-2">
                    <PendingBadge progress={progress} onFill={() => go(form.fields.indexOf(progress.pending[0]!) + 1)} />
                  </div>
                  <ul className="mt-3 space-y-2">
                    {progress.pending.map((f) => (
                      <li key={f.id} className="flex items-center justify-between gap-3">
                        <span className="min-w-0 text-lg">{labelOf(f)}</span>
                        <button type="button" onClick={() => go(form.fields.indexOf(f) + 1)} className="min-h-12 shrink-0 rounded-lg px-2 font-bold text-leaf underline">
                          {t("fillNow")}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="mt-5 space-y-3">
                {/* Without our server the phone can still make the PDF itself, from the print page. */}
                <ExportButtons withText text={formText(form, values)} message={formMessage(form, values)} fileName="arjimitra-form" makePdf={makePdf} onPdfError={() => window.print()} />
                <button type="button" onClick={coverLetter} className={PLAIN}>
                  <Emoji>✉️</Emoji>
                  {t("writeLetter")}
                </button>
              </div>
            </section>
          )}
          <ErrorMessage code={error ?? speech.error} />
        </div>
      </section>
      {/* Pinned below, where a phone's keyboard covers it instead of being pushed up by it. */}
      {mini && tab === "clerk" && (
        <button
          key={flash?.turn}
          type="button"
          data-mini
          onClick={() => router.replace(url(step, "form"), { scroll: false })}
          className={`no-print fixed inset-x-0 bottom-0 z-10 flex min-h-12 items-center gap-2 border-t border-line bg-white px-4 pb-[env(safe-area-inset-bottom)] text-base lg:hidden ${flash ? "field-flash" : ""}`}
        >
          <span className="min-w-0 truncate text-muted">{labelOf(mini)}</span>
          <bdi translate="no" className="max-w-[60%] shrink-0 truncate font-bold">{optionText(values[mini.id] ?? "…")}</bdi>
          {values[mini.id] && <span className="text-emerald-700">✓</span>}
        </button>
      )}

      <section className={`print-area border-line bg-parchment p-3 pb-10 lg:block lg:overflow-y-auto lg:border-s lg:p-8 ${tab === "form" ? "" : "hidden"}`}>
        <FormSheet form={form} subtitle={subtitle} labelOf={labelOf} values={values} progress={progress} atEnd={!field} active={field?.id ?? null} flash={flash} language={language} onEdit={(index) => go(index + 1)} />
      </section>
    </div>
  );
}
