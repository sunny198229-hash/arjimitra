import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { LANGUAGE_CODES } from "@/config/languages";

const read = (code: string) => JSON.parse(readFileSync(`src/i18n/messages/${code}.json`, "utf8")) as Record<string, string>;
const KEPT = /^(OTP|PIN|UPI|PDF|ArjiMitra|WhatsApp|Sarvam|Enter|Shift|RTI|English|Hindi|name|example|com|JPG|PNG|KYC|May|Hack|Code|Clash)$/;

it.each(LANGUAGE_CODES.filter((code) => !["en-IN", "hinglish"].includes(code)))("%s has no text left in English", (code) => {
  const left = Object.entries(read(code)).filter(([, text]) => {
    const words = (text.replace(/\{\w+\}/g, "").match(/[A-Za-z]{3,}/g) ?? []).filter((word) => !KEPT.test(word));
    return words.length > 1 || !/\P{ASCII}/u.test(text);
  });
  expect(left).toEqual([]);
});

/** The script each language is written in. A letter from another one is a slip of the keyboard. */
const SCRIPTS: Record<string, RegExp> = {
  "hi-IN": /\p{Script=Devanagari}/u, "mr-IN": /\p{Script=Devanagari}/u, "bn-IN": /\p{Script=Bengali}/u, "as-IN": /\p{Script=Bengali}/u, "te-IN": /\p{Script=Telugu}/u,
  "ta-IN": /\p{Script=Tamil}/u, "gu-IN": /\p{Script=Gujarati}/u, "kn-IN": /\p{Script=Kannada}/u, "ml-IN": /\p{Script=Malayalam}/u, "pa-IN": /\p{Script=Gurmukhi}/u,
  "od-IN": /\p{Script=Oriya}/u, "ur-IN": /\p{Script=Arabic}/u,
};
it.each(Object.keys(SCRIPTS))("%s uses only its own letters", (code) => {
  const strange = Object.entries(read(code)).filter(([key, text]) => key !== "voiceIn" && [...text].some((letter) => /\p{L}/u.test(letter) && !/[\p{Script=Latin}\p{Script=Common}]/u.test(letter) && !SCRIPTS[code]!.test(letter)));
  expect(strange).toEqual([]);
});

it("has every text in every language", () => {
  const english = read("en-IN");
  for (const code of LANGUAGE_CODES) {
    expect(Object.keys(read(code)).sort(), code).toEqual(Object.keys(english).sort());
    expect(Object.entries(read(code)).filter(([, text]) => !text.trim()), code).toEqual([]);
  }
});
