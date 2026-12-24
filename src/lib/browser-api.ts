import type { LanguageCode } from "@/config/languages";
import { AppError, isErrorCode, type ErrorCode } from "./errors";
import type { Explanation, PaperAnswer } from "./paper";

async function post<T>(path: string, body: FormData | object, timeoutMs: number, signal?: AbortSignal): Promise<T> {
  if (!navigator.onLine) throw new AppError("offline");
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
    const data = (await response.json()) as T & { error?: unknown };
    if (response.ok) return data;
    throw new AppError(isErrorCode(data.error) ? data.error : "service");
  } catch (error) {
    if (error instanceof AppError || signal?.aborted) throw error;
    if (timeout.aborted) throw new AppError("timeout");
    // fetch throws TypeError when the connection drops.
    throw new AppError(error instanceof TypeError ? "offline" : "service");
  }
}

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

export async function askAboutPaper(
  lines: string[],
  question: string,
  history: { question: string; answer: string }[],
  language: LanguageCode,
): Promise<PaperAnswer> {
  return post<PaperAnswer>("/api/paper/ask", { lines, question, history, language }, 120_000);
}

export function toErrorCode(error: unknown): ErrorCode {
  return error instanceof AppError ? error.code : "service";
}
