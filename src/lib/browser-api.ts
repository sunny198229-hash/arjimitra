import type { LanguageCode } from "@/config/languages";
import { AppError, isErrorCode, type ErrorCode } from "./errors";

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

export function toErrorCode(error: unknown): ErrorCode {
  return error instanceof AppError ? error.code : "service";
}
