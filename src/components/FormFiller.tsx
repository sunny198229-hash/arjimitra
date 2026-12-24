"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { getLanguage, type LanguageCode } from "@/config/languages";
import { askAboutPaper, formPdf, toErrorCode } from "@/lib/browser-api";
import type { ErrorCode } from "@/lib/errors";
import { cleanAnswer, formProgress, readConfirmation, type FormField, type FormProblem } from "@/lib/form-values";
import { formText, isSampleForm } from "@/lib/forms";
import type { PaperAnswer } from "@/lib/paper";
import { savedWork } from "@/lib/storage/browser-store";
import type { FormData, SavedSession } from "@/lib/storage/session-store";
import { ErrorMessage } from "./AppScreen";
import { FormSheet } from "./FormSheet";
import { CopyIcon, DownloadIcon, PenIcon, ShareIcon } from "./icons";
import { useLanguage, type MessageKey } from "./LanguageProvider";
import { ListenButton } from "./ListenButton";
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
  const [asking, setAsking] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [note, setNote] = useState<"copied" | "downloaded" | null>(null);
  const [makingPdf, setMakingPdf] = useState(false);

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

  function go(nextStep: number, change: Partial<FormData> = {}) {
    speech.stop();
    setDraft(null);
    setProblem(null);
    setError(null);
    setAsking(false);
    setNote(null);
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

  const question = field && `${t("tellDetail")} ${labelOf(field)}`;
  const confirming = field && draft && `${labelOf(field)}: ${optionText(draft.value)}. ${t("isCorrect")}`;

  // Read each question aloud once: many people using this cannot read the screen.
  const { speak } = speech;
  const spoken = useRef<string | null>(null);
  useEffect(() => {
    const text = question ?? null;
    if (!text || spoken.current === text) return;
    spoken.current = text;
    speak(text);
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
      speech.speak(t(`form_problem_${cleaned.problem}`));
    } else {
      setProblem(null);
      setDraft(cleaned);
      speech.speak(`${labelOf(field)}: ${optionText(cleaned.value)}. ${t("isCorrect")}`);
    }
  }

  function confirm() {
    if (!field || !draft) return;
    const filled = { ...values, [field.id]: draft.value };
    const seen = [...new Set([...visited, field.id])];
    setFlash({ id: field.id, turn: Date.now() });
    go(after(step - 1, seen, filled), { values: filled, visited: seen });
  }

  function change() {
    speech.stop();
    setDraft(null);
    setProblem(null);
    if (question) speech.speak(question);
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
      speech.speak(answerText(reply));
    } catch (cause) {
      setError(toErrorCode(cause));
    }
    setThinking(false);
  }

  const answerText = (reply: PaperAnswer) => (reply.inPaper ? reply.answer || reply.sources.join("\n") : `${t("notInForm")}\n${reply.answer}`.trim());

  function show(done: "copied" | "downloaded") {
    setNote(done);
    setTimeout(() => setNote(null), 3500);
  }

  function saveFile(blob: Blob, name: string) {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
    show("downloaded");
  }

  async function pdf() {
    setMakingPdf(true);
    setError(null);
    try {
      const rows = form.fields.map((f) => ({ label: f.label, own: language === "en-IN" ? "" : labelOf(f), value: values[f.id] ?? "" }));
      const own = language === "en-IN" ? "" : subtitle;
      saveFile(await formPdf({ office: form.office, title: form.title, subtitle: own, rtl: getLanguage(language).dir === "rtl", rows, attachments: form.attachments, byHand: form.byHand }), "form.pdf");
    } catch {
      // The phone can make the PDF itself from the print page.
      window.print();
    }
    setMakingPdf(false);
  }

  async function share() {
    setError(null);
    const text = formText(form, values);
    if (navigator.share) {
      try {
        return await navigator.share({ title: form.title, text });
      } catch (cause) {
        if (cause instanceof DOMException && cause.name === "AbortError") return; // Closed by the person.
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      show("copied");
    } catch {
      setError("service");
    }
  }

  function coverLetter() {
    speech.stop();
    const filled = form.fields.filter((f) => values[f.id]).map((f) => `${f.label}: ${values[f.id]}`);
    session.update({ letterStart: { paper: [form.office, form.title, ...filled], said: [{ question: "", answer: "Write a short cover letter to submit my filled form to this office." }] } });
    router.push("/letter");
  }

  const listenTo = asking ? null : (confirming ?? question);
  const last = flash && form.fields.find((f) => f.id === flash.id);

  return (
    <div className="lg:grid lg:h-[calc(100dvh-3.5rem)] lg:grid-cols-[46fr_54fr]">
      <nav className="no-print sticky top-0 z-10 grid grid-cols-2 gap-1 border-b border-line bg-counter p-2 lg:hidden">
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

      <section className={`no-print bg-counter px-4 pt-4 pb-10 lg:block lg:overflow-y-auto lg:px-8 ${tab === "clerk" ? "" : "hidden"}`}>
        <div className="mx-auto max-w-lg">
          <div className="flex items-center justify-between gap-2">
            <button type="button" disabled={step === 1} onClick={() => go(step - 1)} className="min-h-12 rounded-lg px-2 font-bold text-leaf disabled:text-muted">
              <span aria-hidden="true" className="rtl:hidden">← </span>
              {t("previous")}
            </button>
            <p className="text-center font-bold tabular-nums" data-progress={progress.state}>
              <span dir="ltr">
                {progress.filled} / {total}
              </span>{" "}
              {t("filled")}
            </p>
            <button type="button" disabled={step === total + 1} onClick={() => go(step + 1)} className="min-h-12 rounded-lg px-2 font-bold text-leaf disabled:text-muted">
              {t("next")}
              <span aria-hidden="true" className="rtl:hidden"> →</span>
            </button>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-[#E8E4DC]">
            <div className="h-full rounded-full bg-gradient-to-r from-amber-500 to-emerald-600 transition-all duration-500 ease-out" style={{ width: `${(progress.filled / total) * 100}%` }} />
          </div>

          {asking ? (
            <section className="mt-5">
              <h1 className="text-2xl font-bold">{t("askForm")}</h1>
              {turns.map((turn, i) => (
                <article key={i} className="mt-4 rounded-xl border border-line bg-white p-4">
                  <p dir="auto" className="font-semibold text-muted">
                    {turn.question}
                  </p>
                  <p className="mt-2 text-xl whitespace-pre-line">{answerText(turn)}</p>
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
              {step === 1 && !values[field.id] && data.sample && <p className="mb-4 rounded-xl border border-marigold bg-white p-3 text-base">{t("formDemoNote")}</p>}
              <p className="text-muted">
                {t("tellDetail")} {field.optional && <span className="rounded-full bg-white px-2">{t("optional")}</span>}
              </p>
              <h1 className="text-2xl leading-relaxed font-bold">{labelOf(field)}</h1>
              <div className="mt-2">{listenTo && <ListenButton text={listenTo} />}</div>
              <div role="status">
                {problem && <p className="mt-4 rounded-xl border-2 border-alert bg-white p-4 text-lg font-semibold text-alert">{t(`form_problem_${problem}`)}</p>}
                {draft && (
                  <div className="mt-4 rounded-xl border-2 border-leaf bg-white p-4" data-confirm>
                    <p dir="auto" className="text-2xl font-bold break-words">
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
              <p key={flash?.turn} data-mini className={`mt-4 truncate rounded-xl border border-line bg-white p-3 lg:hidden ${flash ? "field-flash" : ""}`}>
                {last ? (
                  <>
                    <span className="text-muted">{labelOf(last)}</span> <bdi className="font-bold">{optionText(values[last.id] ?? "")}</bdi> <span className="text-emerald-700">✓</span>
                  </>
                ) : (
                  <>
                    <span className="text-muted">{labelOf(field)}</span> <bdi className="font-bold">{optionText(values[field.id] ?? "…")}</bdi>
                  </>
                )}
              </p>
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
                  ? {t("askForm")}
                </button>
              </div>
            </section>
          ) : (
            <section className="mt-6">
              {progress.state === "complete" ? (
                <h1 className="rounded-xl border-2 border-emerald-700 bg-white p-4 text-2xl font-bold text-emerald-800">✓ {t("allComplete")}</h1>
              ) : (
                <div className="rounded-xl border-2 border-marigold bg-amber-50 p-4" data-pending>
                  <h1 className="text-2xl font-bold">
                    ⚠ {t("stillMissing")}: <span className="tabular-nums">{progress.pending.length}</span>
                  </h1>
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
                <button type="button" onClick={pdf} disabled={makingPdf} className="flex min-h-16 w-full items-center justify-center gap-3 rounded-xl bg-leaf px-4 text-xl font-bold text-white active:bg-leaf-dark disabled:bg-line disabled:text-muted">
                  <DownloadIcon />
                  {t(makingPdf ? "makingPdf" : "downloadPdf")}
                </button>
                <button type="button" onClick={() => saveFile(new Blob([formText(form, values)], { type: "text/plain;charset=utf-8" }), "form.txt")} className={PLAIN}>
                  <DownloadIcon />
                  {t("downloadText")}
                </button>
                <a href={`https://wa.me/?text=${encodeURIComponent(formText(form, values))}`} target="_blank" rel="noreferrer" className={PLAIN}>
                  <ShareIcon />
                  {t("shareWhatsApp")}
                </a>
                <button type="button" onClick={share} className={PLAIN}>
                  <CopyIcon />
                  {t("copyLetter")}
                </button>
                <p role="status" className="min-h-8 text-center text-lg font-bold text-emerald-800">
                  {note && `✓ ${t(note)}`}
                </p>
                <button type="button" onClick={coverLetter} className={PLAIN}>
                  <PenIcon />
                  {t("writeLetter")}
                </button>
              </div>
            </section>
          )}
          <ErrorMessage code={error ?? speech.error} />
        </div>
      </section>

      <section className={`print-area border-line bg-[#F4EFE6] p-3 pb-10 lg:block lg:overflow-y-auto lg:border-s lg:p-8 ${tab === "form" ? "" : "hidden"}`}>
        <FormSheet form={form} subtitle={subtitle} labelOf={labelOf} values={values} progress={progress} active={field?.id ?? null} flash={flash} language={language} onEdit={(index) => go(index + 1)} />
      </section>
    </div>
  );
}
