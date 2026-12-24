/**
 * The only place language settings live. To add a language: add an entry here,
 * then run `node --env-file=.env scripts/generate-language-assets.ts`.
 */
export type Language = {
  code: string;
  name: string;
  nativeName: string;
  dir: "ltr" | "rtl";
  /** Saaras speech-to-text */
  speechInput: boolean;
  /** sarvam-105b understands and writes it directly; otherwise we go through English */
  chat: boolean;
  /** Which translation models accept it */
  translation: { mayura: boolean; sarvamTranslate: boolean };
  /** Bulbul voice, or null when the app cannot speak this language */
  voice: string | null;
};

const both = { mayura: true, sarvamTranslate: true };
const formalOnly = { mayura: false, sarvamTranslate: true };

export const LANGUAGES = [
  { code: "en-IN", name: "English", nativeName: "English", dir: "ltr", speechInput: true, chat: true, translation: both, voice: "neha_en_customer" },
  { code: "hinglish", name: "Hindi in English letters", nativeName: "Hinglish", dir: "ltr", speechInput: true, chat: true, translation: { mayura: true, sarvamTranslate: false }, voice: "aparna_hi_customer" },
  { code: "hi-IN", name: "Hindi", nativeName: "हिन्दी", dir: "ltr", speechInput: true, chat: true, translation: both, voice: "aparna_hi_customer" },
  { code: "mr-IN", name: "Marathi", nativeName: "मराठी", dir: "ltr", speechInput: true, chat: true, translation: both, voice: "ishita_mr_conversational" },
  { code: "bn-IN", name: "Bengali", nativeName: "বাংলা", dir: "ltr", speechInput: true, chat: true, translation: both, voice: "roopa_bn_conversational" },
  { code: "te-IN", name: "Telugu", nativeName: "తెలుగు", dir: "ltr", speechInput: true, chat: true, translation: both, voice: "kavitha_te_conversation" },
  { code: "ta-IN", name: "Tamil", nativeName: "தமிழ்", dir: "ltr", speechInput: true, chat: true, translation: both, voice: "nila_ta_customer" },
  { code: "gu-IN", name: "Gujarati", nativeName: "ગુજરાતી", dir: "ltr", speechInput: true, chat: true, translation: both, voice: "pooja_gu_customer" },
  { code: "kn-IN", name: "Kannada", nativeName: "ಕನ್ನಡ", dir: "ltr", speechInput: true, chat: true, translation: both, voice: "spoorthi_kn_customer" },
  { code: "ml-IN", name: "Malayalam", nativeName: "മലയാളം", dir: "ltr", speechInput: true, chat: true, translation: both, voice: "nimisha_ml_companion" },
  { code: "pa-IN", name: "Punjabi", nativeName: "ਪੰਜਾਬੀ", dir: "ltr", speechInput: true, chat: true, translation: both, voice: "anand_pa_customer" },
  { code: "od-IN", name: "Odia", nativeName: "ଓଡ଼ିଆ", dir: "ltr", speechInput: true, chat: true, translation: both, voice: "ipsita_or_customer" },
  { code: "as-IN", name: "Assamese", nativeName: "অসমীয়া", dir: "ltr", speechInput: true, chat: false, translation: formalOnly, voice: null },
  { code: "ur-IN", name: "Urdu", nativeName: "اردو", dir: "rtl", speechInput: true, chat: false, translation: formalOnly, voice: null },
] as const satisfies readonly Language[];

export type LanguageCode = (typeof LANGUAGES)[number]["code"];

export const LANGUAGE_CODES = LANGUAGES.map((l) => l.code) as [LanguageCode, ...LanguageCode[]];

export const SPOKEN_LANGUAGES = LANGUAGES.filter((l) => l.voice !== null);

export function isLanguageCode(value: unknown): value is LanguageCode {
  return LANGUAGES.some((l) => l.code === value);
}

export function getLanguage(code: LanguageCode): Language {
  return LANGUAGES.find((l) => l.code === code)!;
}

/** The language as browsers name it, for `lang` and for dates. */
export function langTag(code: LanguageCode): string {
  if (code === "hinglish") return "hi-Latn-IN";
  // Sarvam calls Odia "od". Everyone else calls it "or".
  return code === "od-IN" ? "or-IN" : code;
}
