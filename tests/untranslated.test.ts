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
