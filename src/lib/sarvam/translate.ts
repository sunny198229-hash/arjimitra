import "server-only";
import type { SarvamAI } from "sarvamai";
import type { LanguageCode } from "../../config/languages";
import { toSarvamCode } from "../language-codes";
import { splitText } from "../split-text";
import { callSarvam, sarvam } from "./call";

const MAX_CHARS = 2000;

/** Formal translation with Sarvam-Translate. Covers every language in the app. */
export async function translateFormal(text: string, from: LanguageCode, to: LanguageCode): Promise<string> {
  if (from === to) return text;
  const parts = await Promise.all(
    splitText(text, MAX_CHARS).map((input) =>
      callSarvam("translate", 25, (options) =>
        sarvam().text.translate(
          {
            input,
            model: "sarvam-translate:v1",
            mode: "formal",
            source_language_code: toSarvamCode(from, "translate") as SarvamAI.TranslateSourceLanguage,
            target_language_code: toSarvamCode(to, "translate") as SarvamAI.TranslateTargetLanguage,
          },
          options,
        ),
      ),
    ),
  );
  return parts.map((p) => p.translated_text).join("\n");
}
