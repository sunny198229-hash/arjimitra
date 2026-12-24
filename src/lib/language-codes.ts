import type { LanguageCode } from "../config/languages";

/** Sarvam services that name Odia `or-IN`. Every other service uses `od-IN`. */
const OR_IN_SERVICES = ["realtime-stt", "dictate", "dubbing", "document-translation"] as const;

export type SarvamService =
  | "stt"
  | "tts"
  | "translate"
  | "transliterate"
  | "document-ai"
  | (typeof OR_IN_SERVICES)[number];

/** Our code -> the code this Sarvam service accepts. Hinglish is Hindi, written in another script. */
export function toSarvamCode(code: LanguageCode, service: SarvamService): string {
  if (code === "hinglish") return "hi-IN";
  if (code === "od-IN" && (OR_IN_SERVICES as readonly string[]).includes(service)) return "or-IN";
  return code;
}

/** A code returned by any Sarvam service -> our code. */
export function fromSarvamCode(code: string): string {
  return code === "or-IN" ? "od-IN" : code;
}
