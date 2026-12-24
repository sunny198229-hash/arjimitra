import type { LanguageCode } from "../config/languages";
import { maskAadhaar, toAsciiDigits } from "./aadhaar";
import { digitsFromWords } from "./letter";
import { containsMarkupOrCode } from "./validators";

export const FIELD_KINDS = ["text", "date", "pin", "mobile", "email", "number", "choice"] as const;
export type FieldKind = (typeof FIELD_KINDS)[number];

export type FormField = {
  id: string;
  /** The official label, in the words of the form */
  label: string;
  /** The label in the person's language, for forms read from a photo */
  own?: Partial<Record<LanguageCode, string>>;
  kind: FieldKind;
  optional?: boolean;
  /** For "choice": the official answers, each with other words that mean the same */
  options?: { value: string; also?: string[] }[];
  /** For dates that must be in the past, such as a date of birth */
  past?: boolean;
};

export type FormProblem = "empty" | "markup" | "date" | "pin" | "mobile" | "email" | "number" | "choice";
export type Cleaned = { value: string; masked: boolean } | { problem: FormProblem };

export const MAX_VALUE_CHARS = 200;

/** Cleans an answer before the person is asked to confirm it. Plain code, so the reply is never a model's own thinking. */
export function cleanAnswer(field: FormField, input: string, today: Date = new Date()): Cleaned {
  const text = input.replace(/\s+/g, " ").trim().slice(0, MAX_VALUE_CHARS).replace(/[\uD800-\uDBFF]$/, "");
  // Only signs or emoji are not an answer to any question on a form.
  if (!/[\p{L}\p{N}]/u.test(text)) return { problem: "empty" };
  // The whole answer counts, also the part that would be cut off.
  if (containsMarkupOrCode(input)) return { problem: "markup" };
  const digits = toAsciiDigits(digitsFromWords(text)).replace(/\D/g, "");
  const done = (value: string | null, problem: FormProblem): Cleaned => (value ? { value, masked: false } : { problem });
  switch (field.kind) {
    case "date":
      return done(cleanDate(text, today, field.past ?? false), "date");
    case "pin":
      return done(/^[1-9]\d{5}$/.test(digits) ? digits : null, "pin");
    case "mobile": {
      const number = digits.length > 10 ? digits.replace(/^(?:0091|91|0)(?=\d{10}$)/, "") : digits;
      return done(/^[6-9]\d{9}$/.test(number) ? number : null, "mobile");
    }
    case "email": {
      const address = text.replace(/\s+/g, "").replace(/[.।]+$/, "").toLowerCase();
      return done(/^[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(address) ? address : null, "email");
    }
    case "number": {
      const number = toAsciiDigits(digitsFromWords(text)).replace(/,/g, "").match(/\d+(\.\d+)?/)?.[0];
      return done(number && Number(number) > 0 ? number : null, "number");
    }
    case "choice":
      return done(cleanChoice(field, text), "choice");
    default: {
      const value = (isPersonName(field) ? withoutNameWords(text) : text).replace(/[\s।]+$/, "").replace(/(?<=\p{L}{3})\.$/u, "");
      const safe = maskAadhaar(value);
      return { value: safe, masked: safe !== value };
    }
  }
}

const isPersonName = ({ id, label }: FormField) => /^(?:name|parent|spouse)$/.test(id) || (/\bname\b/i.test(label) && !/bank|branch|college|institute|school|office|village|company/i.test(label));

const NAME_WORDS =
  /^(?:my (?:full |good )?name is|mera (?:poora |pura )?naa?m|ma[jz]h[ae] (?:purna |poorna )?naa?v|amar (?:puro )?naa?m|en (?:peyar|per)|naa? peru|nanna hesaru|ente peru|maru naa?m|मेरा (?:पूरा )?नाम|माझे (?:पूर्ण )?नाव|माझं (?:पूर्ण )?नाव|আমার (?:পুরো )?নাম|என் பெயர்|నా పేరు|ನನ್ನ ಹೆಸರು|എന്റെ പേര്|મારું નામ|ਮੇਰਾ ਨਾਮ|ਮੇਰਾ ਨਾਂ|ମୋ ନାମ|মোৰ নাম|میرا نام)\s*[:,]?\s+/i;

/** "Majha naav Ramesh Patil aahe" goes onto the form as "Ramesh Patil". */
function withoutNameWords(text: string): string {
  const name = text.replace(NAME_WORDS, "");
  if (name === text) return text;
  return name.replace(/[\s.।]+$/, "").replace(/\s+(?:hai|hain|aa?he|chhe|che|है|हैं|आहे|છે|ਹੈ|ہے)$/i, "").trim() || text;
}

const MONTHS: string[][] = [
  ["jan", "जनवरी", "जानेवारी"],
  ["feb", "फरवरी", "फ़रवरी", "फेब्रुवारी"],
  ["mar", "मार्च"],
  ["apr", "अप्रैल", "एप्रिल"],
  ["may", "मई", "मे"],
  ["jun", "जून"],
  ["jul", "जुलाई", "जुलै"],
  ["aug", "अगस्त", "ऑगस्ट"],
  ["sep", "सितंबर", "सितम्बर", "सप्टेंबर"],
  ["oct", "अक्टूबर", "ऑक्टोबर"],
  ["nov", "नवंबर", "नवम्बर", "नोव्हेंबर"],
  ["dec", "दिसंबर", "दिसम्बर", "डिसेंबर"],
];

/** Reads "01/052006", "1-5-2006" and "1 May 2006" as 01/05/2006. Days come before months, as in India. */
function cleanDate(input: string, today: Date, past: boolean): string | null {
  const text = toAsciiDigits(digitsFromWords(input)).toLowerCase();
  const words = text.match(/[\p{L}\p{M}]+/gu) ?? [];
  const named = MONTHS.findIndex((names) => words.some((word) => names.some((name) => (/^[a-z]/.test(name) ? word.startsWith(name) : word === name))));
  const groups = text.match(/\d+/g) ?? [];
  let parts: string[];
  if (named >= 0) {
    const [day, year] = groups;
    parts = [day ?? "", String(named + 1), year ?? ""];
  } else if (groups.length === 3) {
    parts = groups[0]!.length === 4 ? [groups[2]!, groups[1]!, groups[0]!] : groups;
  } else {
    const all = groups.join("");
    if (all.length !== 8) return null;
    parts = [all.slice(0, 2), all.slice(2, 4), all.slice(4)];
  }
  const [day, month, year] = parts.map(Number) as [number, number, number];
  if (parts[2]!.length !== 4 || year < 1900 || year > 2100) return null;
  const date = new Date(year, month - 1, day);
  // The calendar moves 31 February to March, so a changed day or month means there is no such date.
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  if (past && date > today) return null;
  return `${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}/${year}`;
}

const plain = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();

function cleanChoice(field: FormField, text: string): string | null {
  const said = ` ${plain(text)} `;
  const names = (field.options ?? []).flatMap(({ value, also = [] }) => [value, ...also].map((name) => ({ value, name: plain(name) })));
  // Longest first, so that "female" is not read as "male".
  return names.sort((a, b) => b.name.length - a.name.length).find(({ name }) => name && said.includes(` ${name} `))?.value ?? null;
}

const NO = "no|nope|wrong|change|incorrect|nahi|nahin|galat|nako|nahi nahi|नहीं|नही|नाही|गलत|ग़लत|चुकीचे|चूक|बदलो|बदला|না|ভুল|నో|కాదు|తప్పు|இல்லை|தவறு|ના|ખોટું|ಇಲ್ಲ|ತಪ್ಪು|അല്ല|തെറ്റ്|ਨਹੀਂ|ਗਲਤ|ନା|ଭୁଲ|নহয়|نہیں|غلط".split("|");
const YES = "yes|yeah|yep|correct|right|ok|okay|haan|han|ha|haa|sahi|theek|thik|barobar|ho|hoy|हाँ|हां|हा|सही|ठीक|हो|होय|बरोबर|হ্যাঁ|ঠিক|అవును|సరే|ఆమாம்|ஆம்|ஆமாம்|சரி|હા|બરાબર|ಹೌದು|ಸರಿ|അതെ|ശരി|ਹਾਂ|ਸਹੀ|ਠੀਕ|ହଁ|ଠିକ୍|হয়|ہاں|جی|صحیح|درست".split("|");

/** Whether a short spoken reply confirms a value. Longer replies are a new answer, so they give null. */
export function readConfirmation(text: string): "yes" | "no" | null {
  const words = plain(text.normalize("NFC")).split(" ").filter(Boolean);
  if (words.length === 0 || words.length > 4) return null;
  const has = (list: string[]) => words.some((word) => list.some((known) => known.normalize("NFC") === word));
  // "Sahi nahi hai" means no, so no is looked for first.
  return has(NO) ? "no" : has(YES) ? "yes" : null;
}

export type FormValues = Record<string, string>;
export type FormProgress = {
  filled: number;
  total: number;
  /** Required fields without a value */
  pending: FormField[];
  state: "started" | "pending" | "complete";
};

/** `visited` holds the fields already answered or skipped. A form is complete exactly when every required field has a value. */
export function formProgress(fields: FormField[], values: FormValues, visited: readonly string[]): FormProgress {
  const has = (field: FormField) => Boolean(values[field.id]?.trim());
  const pending = fields.filter((field) => !field.optional && !has(field));
  const seenAll = fields.every((field) => has(field) || visited.includes(field.id));
  return { filled: fields.filter(has).length, total: fields.length, pending, state: pending.length === 0 ? "complete" : seenAll ? "pending" : "started" };
}
