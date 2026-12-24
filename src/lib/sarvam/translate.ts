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
            // Without this, Hindi and Urdu speak to everyone as a woman. This gives the general form.
            speaker_gender: "Male",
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

/** Translates several short texts, in one call when the line breaks survive it. Empty texts stay empty. */
export async function translateList(texts: string[], from: LanguageCode, to: LanguageCode): Promise<string[]> {
  if (from === to) return texts;
  const filled = texts.map((t) => t.replace(/\s+/g, " ").trim());
  const wanted = filled.filter(Boolean);
  const joined = wanted.join("\n");
  let done = joined.length <= MAX_CHARS ? splitLines(await translateFormal(joined, from, to)) : [];
  if (done.length !== wanted.length) done = await Promise.all(wanted.map((t) => translateFormal(t, from, to)));
  return filled.map((t) => (t ? done.shift()! : ""));
}

const splitLines = (text: string) => text.split("\n").map((t) => t.trim()).filter(Boolean);
