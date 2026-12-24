import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { getLanguage, isLanguageCode, LANGUAGES, SPOKEN_LANGUAGES } from "@/config/languages";
import { fromSarvamCode, toSarvamCode } from "@/lib/language-codes";

const messages = (code: string) => JSON.parse(readFileSync(`src/i18n/messages/${code}.json`, "utf8")) as Record<string, string>;

describe("languages", () => {
  it("has 12 Indian languages and English, each once", () => {
    expect(new Set(LANGUAGES.map((l) => l.code)).size).toBe(13);
  });

  it("has no voice for exactly Assamese and Urdu", () => {
    expect(LANGUAGES.filter((l) => !l.voice).map((l) => l.code)).toEqual(["as-IN", "ur-IN"]);
    expect(SPOKEN_LANGUAGES).toHaveLength(11);
  });

  it("sends Assamese and Urdu chat through a translation model that supports them", () => {
    for (const l of LANGUAGES.filter((l) => !l.chat)) expect(l.translation.sarvamTranslate).toBe(true);
  });

  it("lays out only Urdu right to left", () => {
    expect(LANGUAGES.filter((l) => l.dir === "rtl").map((l) => l.code)).toEqual(["ur-IN"]);
  });

  it("recognises valid codes only", () => {
    expect(isLanguageCode("od-IN")).toBe(true);
    expect(isLanguageCode("or-IN")).toBe(false);
    expect(getLanguage("ta-IN").name).toBe("Tamil");
  });

  it.each(LANGUAGES.map((l) => l.code))("%s has every interface message, and its name spoken if it has a voice", (code) => {
    const translated = messages(code);
    expect(Object.keys(translated)).toEqual(Object.keys(messages("en-IN")));
    expect(Object.values(translated).every((text) => text.trim())).toBe(true);
    if (code !== "en-IN") {
      const untranslated = Object.entries(messages("en-IN")).filter(([key, text]) => translated[key] === text);
      expect(untranslated).toEqual([]);
    }
    expect(existsSync(`public/language-names/${code}.mp3`)).toBe(getLanguage(code).voice !== null);
  });
});

describe("Odia codes", () => {
  it.each(["stt", "tts", "translate", "transliterate", "document-ai"] as const)("uses od-IN for %s", (service) => {
    expect(toSarvamCode("od-IN", service)).toBe("od-IN");
  });

  it.each(["realtime-stt", "dictate", "dubbing", "document-translation"] as const)("uses or-IN for %s", (service) => {
    expect(toSarvamCode("od-IN", service)).toBe("or-IN");
    expect(toSarvamCode("hi-IN", service)).toBe("hi-IN");
  });

  it("reads both back as od-IN", () => {
    expect(fromSarvamCode("or-IN")).toBe("od-IN");
    expect(fromSarvamCode("od-IN")).toBe("od-IN");
    expect(fromSarvamCode("ta-IN")).toBe("ta-IN");
  });
});
