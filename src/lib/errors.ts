/** Error codes shared by server and browser. The browser turns each into a message in the user's language. */
export const ERROR_CODES = [
  // The person said no when asked. Nothing is shown.
  "cancelled",
  "mic_denied",
  "mic_missing",
  "no_speech",
  "audio_too_long",
  "text_too_long",
  "offline",
  "timeout",
  "no_credit",
  "busy",
  "too_many_requests",
  "speech_unavailable",
  "paper_type",
  "paper_too_large",
  "paper_unreadable",
  "service",
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

const HTTP_STATUS: Partial<Record<ErrorCode, number>> = {
  no_speech: 422,
  audio_too_long: 413,
  text_too_long: 413,
  timeout: 504,
  no_credit: 503,
  busy: 503,
  too_many_requests: 429,
  speech_unavailable: 422,
  paper_type: 415,
  paper_too_large: 413,
  paper_unreadable: 422,
};

export class AppError extends Error {
  readonly code: ErrorCode;
  constructor(code: ErrorCode) {
    super(code);
    this.name = "AppError";
    this.code = code;
  }
  get httpStatus(): number {
    return HTTP_STATUS[this.code] ?? 502;
  }
}

export function isErrorCode(value: unknown): value is ErrorCode {
  return (ERROR_CODES as readonly unknown[]).includes(value);
}
