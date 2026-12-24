import type { LanguageCode } from "@/config/languages";
import { requireConsent } from "./consent";
import { AppError, isErrorCode, type ErrorCode } from "./errors";
import type { FormDefinition } from "./forms";
import type { Letter, LetterFact, Said } from "./letter";
import type { Explanation, PaperAnswer } from "./paper";
import type { SampleNotice } from "./samples";

async function send<T>(path: string, body: FormData | object, timeoutMs: number, read: (response: Response) => Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!navigator.onLine) throw new AppError("offline");
  // Our own server makes the PDFs. Everything else goes on to Sarvam AI.
  if (!path.endsWith("/pdf")) await requireConsent();
  signal?.throwIfAborted();
  const isForm = body instanceof FormData;
  const timeout = AbortSignal.timeout(timeoutMs);
  let response: Response;
  try {
    response = await fetch(path, {
      method: "POST",
      headers: isForm ? undefined : { "Content-Type": "application/json" },
      body: isForm ? body : JSON.stringify(body),
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
    if (response.ok) return await read(response);
    const data = (await response.json()) as { error?: unknown };
    throw new AppError(isErrorCode(data.error) ? data.error : "service");
  } catch (error) {
    if (error instanceof AppError || signal?.aborted) throw error;
    if (timeout.aborted) throw new AppError("timeout");
    // fetch throws TypeError when the connection drops.
    throw new AppError(error instanceof TypeError ? "offline" : "service");
  }
}

const post = <T>(path: string, body: FormData | object, timeoutMs: number, signal?: AbortSignal) =>
  send(path, body, timeoutMs, (response) => response.json() as Promise<T>, signal);

export async function transcribeClip(audio: Blob, language: LanguageCode): Promise<string> {
  const form = new FormData();
  form.set("audio", audio, "speech");
  form.set("language", language);
  return (await post<{ transcript: string }>("/api/transcribe", form, 60_000)).transcript;
}

export async function getReply(text: string, language: LanguageCode): Promise<string> {
  return (await post<{ reply: string }>("/api/reply", { text, language }, 90_000)).reply;
}

export async function getSpeech(text: string, language: LanguageCode, speakIn: LanguageCode, signal: AbortSignal): Promise<string[]> {
  return (await post<{ audio: string[] }>("/api/speak", { text, language, speakIn }, 60_000, signal)).audio;
}

export type ExplainedPaper = { explanation: Explanation; lines: string[]; partial: boolean };

const POLL_MS = 3_000;
const MAX_READING_MS = 180_000;

/** Sends a paper to be read and returns the job ID. */
export async function sendPaper(file: Blob, signal: AbortSignal): Promise<string> {
  const form = new FormData();
  form.set("file", file, "paper");
  return (await post<{ jobId: string }>("/api/paper/read", form, 90_000, signal)).jobId;
}

/** Waits until every page has been read. */
export async function waitForPaper(jobId: string, signal: AbortSignal, onProgress: (read: number, total: number) => void): Promise<void> {
  for (const started = Date.now(); Date.now() - started < MAX_READING_MS; ) {
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
    signal.throwIfAborted();
    const status = await post<{ state: string; pagesRead: number; pagesTotal: number }>("/api/paper/status", { jobId }, 20_000, signal);
    onProgress(status.pagesRead, status.pagesTotal);
    if (status.state === "done") return;
  }
  throw new AppError("timeout");
}

export async function explainPaper(jobId: string, language: LanguageCode, signal: AbortSignal): Promise<ExplainedPaper> {
  return post<ExplainedPaper>("/api/paper/explain", { jobId, language }, 120_000, signal);
}

export async function explainSample(sample: SampleNotice, language: LanguageCode, signal: AbortSignal): Promise<ExplainedPaper> {
  return post<ExplainedPaper>("/api/paper/explain", { sample, language }, 120_000, signal);
}

export async function askAboutPaper(
  lines: string[],
  question: string,
  history: { question: string; answer: string }[],
  language: LanguageCode,
): Promise<PaperAnswer> {
  return post<PaperAnswer>("/api/paper/ask", { lines, question, history, language }, 120_000);
}

/** Which part of the app the person needs, from what they said. */
export async function chooseTask(text: string, language: LanguageCode): Promise<"paper" | "form" | "letter" | "unclear"> {
  return (await post<{ task: "paper" | "form" | "letter" | "unclear" }>("/api/start", { text, language }, 60_000)).task;
}

export type LetterFacts = { paper: string[]; said: Said[]; language: LanguageCode };
export type LetterPlan = { purposeClear: boolean; missing: LetterFact[] };
/** The letter in English for changing it, in the office's language, and in the person's own. */
export type WrittenLetter = { letter: Letter; office: Letter; own: Letter };

export async function planLetter(facts: LetterFacts): Promise<LetterPlan> {
  return post<LetterPlan>("/api/letter/plan", facts, 120_000);
}

export async function writeLetter(facts: LetterFacts, officeLanguage: LanguageCode, letter: Letter | null, rewrite: boolean): Promise<WrittenLetter> {
  return post<WrittenLetter>("/api/letter/write", { ...facts, officeLanguage, letter, rewrite }, 120_000);
}

export async function letterPdf(letter: Letter, language: LanguageCode): Promise<Blob> {
  return send("/api/letter/pdf", { letter, language }, 60_000, (response) => response.blob());
}

/** The details a blank form asks for, from a photo that was already read. */
export async function readForm(jobId: string, language: LanguageCode, signal: AbortSignal): Promise<FormDefinition> {
  return post<FormDefinition>("/api/form/read", { jobId, language }, 120_000, signal);
}

export type PrintedForm = { office: string; title: string; subtitle: string; rtl: boolean; rows: { label: string; own: string; value: string }[]; attachments: string[]; byHand: string[] };

export async function formPdf(form: PrintedForm): Promise<Blob> {
  return send("/api/form/pdf", form, 60_000, (response) => response.blob());
}

export function toErrorCode(error: unknown): ErrorCode {
  return error instanceof AppError ? error.code : "service";
}
