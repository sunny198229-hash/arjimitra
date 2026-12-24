import "server-only";
import type { SarvamAI } from "sarvamai";
import { getLanguage, type LanguageCode } from "../../config/languages";
import { toSarvamCode } from "../language-codes";
import { keepNumberOrder, splitText, withoutOrderMarks } from "../split-text";
import { callSarvam, sarvam } from "./call";

/** Text typed in English letters, such as "majha water bill jast alay". */
const inEnglishLetters = (text: string) => /[a-z]/i.test(text) && !/[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u.test(text);

/** Sarvam-Translate writes formal text in every language. Only Mayura writes everyday Hindi in English letters, and reads the other languages in them. */
function modelFor(from: LanguageCode, to: LanguageCode, text = "") {
  if (to === "hinglish") return { model: "mayura:v1", mode: "code-mixed", output_script: "roman", maxChars: 1000 } as const;
  if (from === "hinglish") return { model: "mayura:v1", mode: "formal", output_script: undefined, maxChars: 1000 } as const;
  // The words may be the person's language or plain English, so Mayura finds out which.
  if (from !== "en-IN" && inEnglishLetters(text)) return { model: "mayura:v1", mode: "formal", output_script: undefined, maxChars: 1000, detect: true } as const;
  return { model: "sarvam-translate:v1", mode: "formal", output_script: undefined, maxChars: 2000 } as const;
}

/** Formal translation with Sarvam-Translate. Hinglish comes out as people type it. */
export async function translateFormal(text: string, from: LanguageCode, to: LanguageCode, speaker: "Male" | "Female" = "Male"): Promise<string> {
  if (from === to) return text;
  const { maxChars, detect, ...model } = { detect: false, ...modelFor(from, to, text) };
  if (detect) {
    const translated = await Promise.all(splitText(text, maxChars).map((input) => callSarvam("translate", 25, (options) => sarvam().text.translate({ input, ...model, source_language_code: "auto", target_language_code: "en-IN" }, options)))).catch(() => null);
    // The words as they were typed are still understood by the model that writes the answer.
    return translated ? translated.map((part) => part.translated_text).join("\n") : text;
  }
  const parts = await Promise.all(
    splitText(withoutOrderMarks(text), maxChars).map((input) =>
      callSarvam("translate", 25, (options) =>
        sarvam().text.translate(
          {
            input,
            ...model,
            // Without this, Hindi and Urdu speak to everyone as a woman. This gives the general form.
            speaker_gender: speaker,
            source_language_code: toSarvamCode(from, "translate") as SarvamAI.TranslateSourceLanguage,
            target_language_code: toSarvamCode(to, "translate") as SarvamAI.TranslateTargetLanguage,
          },
          options,
        ),
      ),
    ),
  );
  const translated = parts.map((p) => p.translated_text).join("\n");
  return getLanguage(to).dir === "rtl" ? keepNumberOrder(translated) : translated;
}

/** An answer from English the way people speak, keeping office words such as bill and meter. For languages Mayura does not write, the formal text. */
export async function translateSpoken(text: string, to: LanguageCode): Promise<string> {
  if (to === "en-IN" || to === "hinglish" || !getLanguage(to).translation.mayura) return translateFormal(text, "en-IN", to);
  try {
    const parts = await Promise.all(
      splitText(text, 1000).map((input) =>
        callSarvam("translate", 25, (options) =>
          sarvam().text.translate(
            { input, model: "mayura:v1", mode: "modern-colloquial", source_language_code: "en-IN", target_language_code: toSarvamCode(to, "translate") as SarvamAI.TranslateTargetLanguage },
            options,
          ),
        ),
      ),
    );
    return parts.map((part) => part.translated_text).join("\n");
  } catch {
    return translateFormal(text, "en-IN", to);
  }
}

/** Translates several short texts, in one call when the line breaks survive it. Empty texts stay empty. */
export async function translateList(texts: string[], from: LanguageCode, to: LanguageCode, speaker: "Male" | "Female" = "Male"): Promise<string[]> {
  if (from === to) return texts;
  const filled = texts.map((t) => t.replace(/\s+/g, " ").trim());
  const wanted = filled.filter(Boolean);
  const done = await translateLines(wanted, from, to, speaker);
  return filled.map((t) => (t ? done.shift()! : ""));
}

/** One request for all lines saves time and rate limit. If they are too long or a line break is lost, halve and try again. */
async function translateLines(lines: string[], from: LanguageCode, to: LanguageCode, speaker: "Male" | "Female" = "Male"): Promise<string[]> {
  if (lines.length === 0) return [];
  const joined = lines.join("\n");
  if (lines.length === 1) return [(await translateFormal(joined, from, to, speaker)).replace(/\s+/g, " ").trim()];
  if (joined.length <= modelFor(from, to, joined).maxChars) {
    const done = splitLines(await translateFormal(joined, from, to, speaker));
    if (done.length === lines.length) return done;
  }
  const half = Math.ceil(lines.length / 2);
  return (await Promise.all([translateLines(lines.slice(0, half), from, to, speaker), translateLines(lines.slice(half), from, to, speaker)])).flat();
}

const splitLines = (text: string) => text.split("\n").map((t) => t.trim()).filter(Boolean);
