import type { LanguageCode } from "../../config/languages";

/** How each language says "or" and "rupees", for signs a voice would read wrongly. */
const WORDS: Record<LanguageCode, { or: string; rupees: string }> = {
  hinglish: { or: "ya", rupees: "rupaye" },
  "hi-IN": { or: "या", rupees: "रुपये" },
  "bn-IN": { or: "বা", rupees: "টাকা" },
  "mr-IN": { or: "किंवा", rupees: "रुपये" },
  "te-IN": { or: "లేదా", rupees: "రూపాయలు" },
  "ta-IN": { or: "அல்லது", rupees: "ரூபாய்" },
  "gu-IN": { or: "અથવા", rupees: "રૂપિયા" },
  "kn-IN": { or: "ಅಥವಾ", rupees: "ರೂಪಾಯಿ" },
  "ml-IN": { or: "അല്ലെങ്കിൽ", rupees: "രൂപ" },
  "pa-IN": { or: "ਜਾਂ", rupees: "ਰੁਪਏ" },
  "od-IN": { or: "କିମ୍ବା", rupees: "ଟଙ୍କା" },
  "as-IN": { or: "বা", rupees: "টকা" },
  "ur-IN": { or: "یا", rupees: "روپے" },
  "en-IN": { or: "or", rupees: "rupees" },
};

/** Rewrites signs and short forms so that a voice reads them as a person would. */
export function sanitizeForTTS(text: string, language: LanguageCode): string {
  const { or, rupees } = WORDS[language];
  return text
    .replace(/^\s*[?•\-–—*]+\s*/gm, "")
    .replace(/https?:\/\/\S+|\bwww\.\S+/gi, "")
    .replace(/[*_#`~]+/g, "")
    .replace(/[[\]]/g, "")
    .replace(/\p{Extended_Pictographic}|[\u{1F1E6}-\u{1F1FF}✓✕]|\u{FE0F}|(?<=\p{Extended_Pictographic}\u{FE0F}?)\u{200D}/gu, "")
    // Only between words: 01/05/2006 is a date.
    .replace(/(?<=[\p{L}\p{M}])\s*\/\s*(?=\p{L})/gu, ` ${or} `)
    .replace(/(?:₹|\bRs\.?)\s*(\p{Nd}[\p{Nd},]*(?:\.\p{Nd}+)?)/gu, `$1 ${rupees}`)
    .replace(/₹/g, ` ${rupees} `)
    .replace(/\bPIN code\b/gi, "pin code")
    .replace(/\bDOB\b/g, "date of birth")
    .replace(/\bRTI\b/g, "R T I")
    // Every pause below is one the voice would stretch into a breath. A time such as 10:00 stays.
    .replace(/(?<!\p{Nd})\s*:|:(?!\p{Nd})/gu, ",")
    .replace(/\s*[—–•;]+\s*|\s+-+\s+/g, ", ")
    .replace(/…|\.{2,}/g, ".")
    .replace(/\s*\n+\s*/g, ". ")
    .replace(/\s+/g, " ")
    .replace(/\s+([.,?!।۔؟])/g, "$1")
    .replace(/,+(?=[.?!।۔؟])/g, "")
    .replace(/([.,?!।۔؟])(?:\s*[.,।])+/g, "$1")
    .replace(/([?!])\1+/g, "$1")
    .replace(/^[\s.,?!।۔؟]+/, "")
    .trim();
}
