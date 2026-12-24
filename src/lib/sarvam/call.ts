import "server-only";
import { SarvamAIClient, SarvamAIError, SarvamAITimeoutError } from "sarvamai";
import { AppError, type ErrorCode } from "../errors";

type CallOptions = { timeoutInSeconds: number; maxRetries: 0 };

const MAX_RETRIES = 2;
const MAX_WAIT_MS = 8_000;

let client: SarvamAIClient | undefined;

export function sarvam(): SarvamAIClient {
  const apiSubscriptionKey = process.env.SARVAM_API_KEY;
  if (!apiSubscriptionKey) {
    console.error(JSON.stringify({ sarvam: "config", error: "SARVAM_API_KEY is not set" }));
    throw new AppError("service");
  }
  return (client ??= new SarvamAIClient({ apiSubscriptionKey }));
}

/**
 * Runs one Sarvam call with a timeout, limited retries and a request-ID log line.
 * Logs never include the request or response body.
 */
export async function callSarvam<T>(
  service: string,
  timeoutInSeconds: number,
  run: (options: CallOptions) => Promise<T>,
  sleep: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms)),
): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    const started = Date.now();
    try {
      // We retry here, not in the SDK, because some 429s must not be retried.
      const result = await run({ timeoutInSeconds, maxRetries: 0 });
      log({ service, attempt, ms: Date.now() - started, status: 200, requestId: requestIdOf(result) });
      return result;
    } catch (error) {
      if (error instanceof AppError) throw error;
      const { code, retry } = classify(error);
      const status = error instanceof SarvamAIError ? error.statusCode : undefined;
      const requestId = error instanceof SarvamAIError ? (bodyOf(error).request_id ?? error.requestId) : undefined;
      log({ service, attempt, ms: Date.now() - started, status, sarvamCode: bodyOf(error).code, requestId });
      if (!retry || attempt >= MAX_RETRIES) throw new AppError(code);
      await sleep(waitTime(error, attempt));
    }
  }
}

export function classify(error: unknown): { code: ErrorCode; retry: boolean } {
  if (error instanceof SarvamAITimeoutError) return { code: "timeout", retry: false };
  if (!(error instanceof SarvamAIError)) return { code: "service", retry: false };
  const status = error.statusCode;
  if (status === 402) return { code: "no_credit", retry: false };
  if (status === 429) {
    if (bodyOf(error).code === "seat_budget_exhausted_error") return { code: "no_credit", retry: false };
    return { code: "busy", retry: true };
  }
  // Document AI codes for damaged, locked or oversized files.
  if (status === 413) return { code: "paper_too_large", retry: false };
  if (status === 400 && bodyOf(error).code?.startsWith("INPUT_")) return { code: "paper_unreadable", retry: false };
  if (status === 503) return { code: "busy", retry: true };
  // No status means the connection failed before Sarvam answered.
  if (status === undefined || status === 500 || status === 502) return { code: "service", retry: true };
  return { code: "service", retry: false };
}

function waitTime(error: unknown, attempt: number): number {
  const header = error instanceof SarvamAIError ? error.rawResponse?.headers.get("retry-after") : null;
  const seconds = Number(header);
  const wait = header && Number.isFinite(seconds) ? seconds * 1000 : 1000 * 2 ** attempt;
  return Math.min(Math.max(wait, 0), MAX_WAIT_MS);
}

function bodyOf(error: unknown): { code?: string; request_id?: string } {
  const body = error instanceof SarvamAIError ? (error.body as { error?: unknown } | undefined) : undefined;
  if (!body || typeof body !== "object") return {};
  // Speech and text errors are nested under "error". Document AI puts the same fields at the top.
  return body.error && typeof body.error === "object" ? body.error : (body as { code?: string; request_id?: string });
}

function requestIdOf(result: unknown): unknown {
  const r = result as { request_id?: unknown; id?: unknown; job_id?: unknown } | null;
  return r?.request_id ?? r?.id ?? r?.job_id;
}

function log(entry: Record<string, unknown>) {
  console.info(JSON.stringify({ sarvam: true, ...entry }));
}
