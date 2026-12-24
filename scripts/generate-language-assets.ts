/**
 * Creates the interface text and spoken language names for every language in languages.ts.
 * Only missing text is translated, so human corrections are kept.
 *
 *   node --env-file=.env scripts/generate-language-assets.ts
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { SarvamAIClient } from "sarvamai";
import { LANGUAGES, type Language } from "../src/config/languages.ts";

const client = new SarvamAIClient({ apiSubscriptionKey: process.env.SARVAM_API_KEY!, timeoutInSeconds: 60 });
const messagesDir = new URL("../src/i18n/messages/", import.meta.url);
const namesDir = new URL("../public/language-names/", import.meta.url);
const reviewFile = new URL("../src/i18n/needs-review.json", import.meta.url);

type Messages = Record<string, string>;
const readJson = <T>(url: URL, fallback: T): T => (existsSync(url) ? JSON.parse(readFileSync(url, "utf8")) : fallback);
const writeJson = (url: URL, value: unknown) => writeFileSync(url, JSON.stringify(value, null, 2) + "\n");

const english = readJson<Messages>(new URL("en-IN.json", messagesDir), {});
// Lists the machine-translated keys a native speaker still has to check. Remove a key once it is checked.
const needsReview = readJson<Record<string, string[]>>(reviewFile, {});

async function translateWithChat(language: Language, source: Messages): Promise<Messages> {
  const response = await client.chat.completionsV2({
    model: "sarvam-105b",
    reasoning_effort: "low",
    temperature: 0.2,
    max_tokens: 4096,
    stream: false,
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "translation",
        strict: true,
        schema: {
          type: "object",
          properties: Object.fromEntries(Object.keys(source).map((key) => [key, { type: "string" }])),
          required: Object.keys(source),
          additionalProperties: false,
        },
      },
    },
    messages: [
      {
        role: "system",
        content:
          `Translate the values of this JSON from English to ${language.name}, in its own script. ` +
          "They are buttons and messages in a phone app for people who may read very little: use short, everyday, polite words. " +
          "Keep Sarvam AI, OTP and PIN in Latin letters. Return JSON with exactly the same keys.",
      },
      { role: "user", content: JSON.stringify(source) },
    ],
  });
  return JSON.parse(response.choices[0]?.message.content ?? "{}");
}

async function translateLines(language: Language, source: Messages): Promise<Messages> {
  const result: Messages = {};
  for (const [key, input] of Object.entries(source)) {
    const { translated_text } = await client.text.translate({
      input,
      model: "sarvam-translate:v1",
      source_language_code: "en-IN",
      target_language_code: language.code as "ur-IN",
    });
    result[key] = translated_text;
  }
  return result;
}

/** Uses the real danda, and drops a full stop the English does not have (button labels). */
function tidy(text: string, source: string): string {
  const clean = text.trim().replace(/\s*\|/g, "।");
  return /[.?!]$/.test(source) ? clean : clean.replace(/[\s.।۔]+$/u, "");
}

async function buildMessages(language: Language) {
  const file = new URL(`${language.code}.json`, messagesDir);
  const existing = readJson<Messages>(file, {});
  const missing = Object.entries(english).filter(([key, text]) => !existing[key] || existing[key] === text);
  const added: Messages = {};
  for (let i = 0; i < missing.length; i += 17) {
    const batch = Object.fromEntries(missing.slice(i, i + 17));
    const translated = language.chat ? await translateWithChat(language, batch) : {};
    // The chat model sometimes returns the English unchanged. The translation model does those lines.
    const left = Object.entries(batch).filter(([key, text]) => !translated[key]?.trim() || translated[key] === text);
    Object.assign(translated, await translateLines(language, Object.fromEntries(left)));
    for (const key of Object.keys(batch)) {
      if (typeof translated[key] !== "string" || !translated[key].trim() || translated[key] === english[key]) {
        throw new Error(`${language.code}: ${key} was not translated`);
      }
      added[key] = tidy(translated[key], batch[key]!);
    }
  }
  writeJson(file, Object.fromEntries(Object.keys(english).map((key) => [key, added[key] ?? existing[key]])));
  needsReview[language.code] = [...new Set([...(needsReview[language.code] ?? []), ...Object.keys(added)])];
  console.log(`${language.code}: ${missing.length} translated`);
}

async function buildName(language: Language) {
  const file = new URL(`${language.code}.mp3`, namesDir);
  if (!language.voice || existsSync(file)) return;
  const { audios } = await client.textToSpeech.convert({
    text: language.nativeName,
    model: "bulbul:v4-flash",
    language_code: language.code as "hi-IN",
    speaker: language.voice as "shubh",
    output_audio_codec: "mp3",
  });
  writeFileSync(file, Buffer.from(audios[0]!, "base64"));
  console.log(`${language.code}: name spoken`);
}

mkdirSync(namesDir, { recursive: true });
const results = await Promise.allSettled(
  (LANGUAGES as readonly Language[]).flatMap((l) => (l.code === "en-IN" ? [buildName(l)] : [buildMessages(l), buildName(l)])),
);
writeJson(reviewFile, needsReview);
for (const r of results) {
  if (r.status === "rejected") {
    process.exitCode = 1;
    const e = r.reason as { statusCode?: number; message?: string };
    console.error("FAILED", e.statusCode ?? "", e.message);
  }
}
