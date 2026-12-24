import { toAsciiDigits } from "./aadhaar";
import { numbersIn, numbersSupported } from "./paper";
import { splitSentences } from "./split-text";

export const LETTER_KINDS = ["complaint", "request", "reply", "leave", "bank", "rti"] as const;

export type Letter = {
  kind: (typeof LETTER_KINDS)[number];
  date: string;
  to: string[];
  subject: string;
  greeting: string;
  body: string[];
  closing: string;
  sender: string[];
};

/** Something the person told us. `question` is empty for what they said first; `answer` is empty when they do not know. */
export type Said = { question: string; answer: string };

/** Facts a letter can need. The name is also the blank shown when nobody knows it, as in "[Date of payment]". The screen asks for each with the message `ask_<fact>`. */
export const LETTER_FACTS = {
  payment_date: "Date of payment",
  receipt_number: "Receipt number",
  problem: "What is wrong",
  place: "Place of the problem",
  since: "Since when",
  leave_days: "First and last day of leave",
  reason: "Reason",
  class_or_job: "Class or job",
  bank_branch: "Bank and branch",
  account_number: "Account number",
  information: "Information wanted",
  office: "Name of the office",
  address: "Your address",
  name: "Your name",
} as const;
export type LetterFact = keyof typeof LETTER_FACTS;

const NEEDED: Record<Letter["kind"], LetterFact[]> = {
  complaint: ["problem", "place", "since", "office", "name"],
  request: ["office", "address", "name"],
  reply: ["office", "name"],
  leave: ["leave_days", "reason", "class_or_job", "name"],
  bank: ["bank_branch", "account_number", "name"],
  rti: ["information", "office", "address", "name"],
};

export const MAX_QUESTIONS = 5;

/** The facts to ask for: only what this kind of letter needs and nobody has given yet. */
export function missingFacts(kind: Letter["kind"], alreadyPaid: boolean, known: Record<LetterFact, string>): LetterFact[] {
  const needed: LetterFact[] = [...(alreadyPaid ? (["payment_date", "receipt_number"] as const) : []), ...NEEDED[kind]];
  return needed.filter((fact) => !known[fact].trim()).slice(0, MAX_QUESTIONS);
}

export const MAX_SAID = 20;

/** Applies `change` to every piece of text in a letter, keeping its shape. */
export function mapLetter(letter: Letter, change: (text: string, index: number) => string): Letter {
  let index = 0;
  const one = (text: string) => change(text, index++);
  return {
    kind: letter.kind,
    date: one(letter.date),
    to: letter.to.map(one),
    subject: one(letter.subject),
    greeting: one(letter.greeting),
    body: letter.body.map(one),
    closing: one(letter.closing),
    sender: letter.sender.map(one),
  };
}

export function letterParts(letter: Letter): string[] {
  const parts: string[] = [];
  mapLetter(letter, (text) => (parts.push(text), text));
  return parts;
}

/** The letter as plain text, for copying, sharing and reading aloud. */
export function letterText(letter: Letter): string {
  return [letter.date, letter.to.join("\n"), letter.subject, letter.greeting, ...letter.body, [letter.closing, ...letter.sender].join("\n")].join("\n\n");
}

/** Facts still missing, such as "[Account number]". */
export function blanksIn(letter: Letter): string[] {
  return [...new Set(letterParts(letter).flatMap((part) => part.match(/\[[^\]]+\]/g) ?? []))];
}

const UNITS = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const TENS = "twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
const SCALES: Record<string, number> = { hundred: 100, thousand: 1000, lakh: 100_000, crore: 10_000_000 };
const ORDINALS: Record<string, string> = {
  first: "one", second: "two", third: "three", fifth: "five", eighth: "eight", ninth: "nine", twelfth: "twelve",
  ...Object.fromEntries(TENS.map((ten) => [ten.replace(/y$/, "ieth"), ten])),
  ...Object.fromEntries(["four", "six", "seven", "ten", ...UNITS.slice(11, 12), ...UNITS.slice(13)].map((unit) => [`${unit}th`, unit])),
};
const NUMBER_WORD = [...UNITS, ...TENS, ...Object.keys(SCALES), ...Object.keys(ORDINALS)].sort((a, b) => b.length - a.length).join("|");
const NUMBER_WORDS = new RegExp(`\\b(?:${NUMBER_WORD})(?:[\\s-]+(?:and\\s+)?(?:${NUMBER_WORD}))*\\b`, "gi");

/** Writes "two thousand four hundred" as "2400", so it can be compared with the facts. Numbers below `min` stay as words. */
export function digitsFromWords(text: string, min = 0): string {
  return text.replace(NUMBER_WORDS, (found) => {
    const words = found.toLowerCase().split(/[\s-]+/).filter((word) => word !== "and").map((word) => ORDINALS[word] ?? word);
    // "nine eight seven" is a number read out digit by digit.
    if (words.length > 1 && words.every((word) => UNITS.indexOf(word) >= 0 && UNITS.indexOf(word) < 10)) {
      return words.map((word) => UNITS.indexOf(word)).join("");
    }
    let total = 0;
    let part = 0;
    for (const word of words) {
      if (word === "hundred") part = (part || 1) * 100;
      else if (SCALES[word]) {
        total += (part || 1) * SCALES[word];
        part = 0;
      } else part += UNITS.includes(word) ? UNITS.indexOf(word) : (TENS.indexOf(word) + 2) * 10;
    }
    return total + part < min ? found : String(total + part);
  });
}

const NUMBER = /\d[\d,]*(?:\.\d+)?/g;
const LIST_NUMBER = /^\d{1,2}[.)]\s/;
const MONTHS = "january february march april may june july august september october november december".split(" ");
const MONTH = "(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?";
const WRITTEN_DATE = new RegExp(`\\b(?:(\\d{1,2})(?:st|nd|rd|th)?(?: of)? )?${MONTH}(?: (\\d{1,2})(?:st|nd|rd|th)?(?=,|\\b(?!\\d)))?(?:,? (\\d{4}))?\\b`, "gi");
const NUMERIC_DATE = /\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})\b/g;

type DateParts = { found: string; day: number; month: number; year: number };

/** Dates written in English or as 18/12/2026. Parts that are not given are 0. */
function datesIn(text: string): DateParts[] {
  const plain = toAsciiDigits(text);
  const written = [...plain.matchAll(WRITTEN_DATE)].map((m) => ({
    found: m[0],
    day: Number(m[1] ?? m[3] ?? 0),
    month: MONTHS.findIndex((name) => name.startsWith(m[2]!.toLowerCase())) + 1,
    year: Number(m[4] ?? 0),
  }));
  const numeric = [...plain.matchAll(NUMERIC_DATE)].map((m) => ({
    found: m[0],
    day: Number(m[1]),
    month: Number(m[2]),
    year: Number(m[3]!.length === 2 ? `20${m[3]}` : m[3]),
  }));
  // "may" alone is usually the verb.
  return [...written.filter((d) => d.day || d.year), ...numeric];
}

/** Dates that mix parts of different known dates, such as the right day with the wrong year. */
function wrongDates(text: string, known: string): string[] {
  const knownDates = datesIn(known);
  return datesIn(text)
    .filter(({ day, month, year }) => {
      const sameMonth = knownDates.filter((k) => k.month === month);
      // Nothing to compare with, for example a month written in another language: the numbers are still checked.
      if (sameMonth.length === 0) return false;
      return !sameMonth.some((k) => (!day || !k.day || k.day === day) && (!year || !k.year || k.year === year));
    })
    .map((date) => date.found);
}

/** Reference numbers such as SESC/DN/4471. One with a part missing is wrong, even though its digits are known. */
const REFERENCE = /\b(?=[A-Z0-9/-]*\d)(?=[A-Z0-9/-]*[A-Z])[A-Z0-9]+(?:[/-][A-Z0-9]+)+\b/g;
const plainReference = (text: string) => text.toUpperCase().replace(/[^A-Z0-9]/g, "");

/** A year must be given exactly. Other numbers may be written differently, such as 2400 and 2,400.00. */
function isKnownNumber(number: string, known: string): boolean {
  if (/^20\d\d$/.test(number)) return numbersIn(known).includes(number) || datesIn(known).some((date) => String(date.year) === number);
  return numbersSupported(number, known);
}

/** True when the text has a number or date that neither the paper nor the person gave. */
export function hasUnknownNumber(text: string, known: string): boolean {
  return blankUnknownNumbers(text, known) !== text;
}

/** Puts a visible blank in place of every number or date nobody gave us. */
export function blankUnknownNumbers(text: string, known: string): string {
  const start = text.match(LIST_NUMBER)?.[0] ?? "";
  let rest = text.slice(start.length);
  for (const date of wrongDates(rest, known)) rest = rest.replace(date, "[date]");
  rest = rest.replace(REFERENCE, (reference) => (plainReference(known).includes(plainReference(reference)) ? reference : "[number]"));
  return start + rest.replace(NUMBER, (number) => (isKnownNumber(number, known) ? number : "[number]"));
}

const NOT_KNOWN = /\b(?:do not|don't|does not|cannot|can't) (?:currently )?(?:know|have|remember|recall)\b|\bnot (?:available|known|with me)\b/i;

/** A letter shows a blank for a missing fact. It never tells the office that the person does not know something. */
export function withoutNotKnowing(text: string): string {
  return splitSentences(text.replace(/,?\s*(?:but|however,?|although)\s+I (?:do not|don't|cannot|can't) (?:currently )?(?:know|have|remember|recall)\b[^.\n]*/gi, ""))
    .filter((sentence) => !(NOT_KNOWN.test(sentence) && /\b(date|number|details?|method|name|receipt)\b/i.test(sentence)))
    .join(" ");
}

const CONTACT_BLANK = /\[[^\]]*\b(?:roll|consumer|contact|phone|mobile|id)\b[^\]]*\]/i;

/** Contact and ID numbers nobody mentioned are not needed, so they get no blank. */
export function withoutContactBlanks(text: string): string {
  return splitSentences(text).filter((sentence) => !CONTACT_BLANK.test(sentence)).join(" ");
}

/** "My name is Meera Jadhav." becomes "Meera Jadhav". Empty when the answer is not simply a name. */
export function nameFrom(answer: string): string {
  const name = answer.trim().replace(/^(?:my (?:full |good )?name(?: is|:)?|i am|i'm|this is|it is)\s+/i, "").replace(/[.,!\s]+$/, "");
  return name && name.split(/\s+/).length <= 5 && !/[\d?[\]]/.test(name) ? name : "";
}

const NAME_BLANK = /\[(?:your |the )?(?:full )?name(?: of the person)?\]/gi;

/** Puts a name the person gave into its blank. */
export function fillName(text: string, name: string): string {
  return name ? text.replace(NAME_BLANK, name) : text;
}

export const OFFICE_BLANK = `[${LETTER_FACTS.office}]`;
const TITLE = /^(?:to,?\s+)?(?:(?:smt|shri|sri|mrs|mr|ms|miss|kumari|dr)\b\.?\s*)?/i;

/** Signs with the name the letter itself gives, for people who said it without being asked. */
export function signWithNameInBody(sender: string[], body: string[]): string[] {
  // A full stop belongs to the name only after an initial.
  const name = /\bMy name is ((?:\p{Lu}\.|\p{Lu}\p{L}*)(?: (?:\p{Lu}\.|\p{Lu}\p{L}*)){0,3})/u.exec(body.join("\n"))?.[1];
  return name ? sender.map((line) => (line === "[Your name]" ? name : line)) : sender;
}

/** The address lines of the office. A line with the sender's own name is a mistake, and "the bank" is no name. */
export function officeLines(to: string[], sender: string[]): string[] {
  const name = (sender[0] ?? "").split(",")[0]!.replace(TITLE, "").trim().toLowerCase();
  const lines = to
    .filter((line) => !/\[your/i.test(line) && !(name && !name.startsWith("[") && line.toLowerCase().includes(name)))
    .filter((line) => !/^(?:the|my|your) (?:bank|branch|office|school|college|company)$/i.test(line.trim()));
  return lines.length ? lines : [OFFICE_BLANK];
}

/** The address when the person was asked for the office and does not know it. Nothing is guessed. */
export function unknownOffice(kind: Letter["kind"]): string[] {
  return kind === "rti" ? ["The Public Information Officer", OFFICE_BLANK] : [OFFICE_BLANK];
}

const ENCLOSED = /\b(enclos|attach)/i;

/** Drops sentences that say something is enclosed, unless the person spoke of a copy or of sending something. */
export function withoutInventedEnclosure(text: string, saidInEnglish: string): string {
  if (/\b(cop(y|ies)|enclos|attach|send|sent|submit)/i.test(saidInEnglish)) return text;
  return splitSentences(text).filter((sentence) => !ENCLOSED.test(sentence)).join(" ");
}

const LAW = /\b(Sections?|Act|Acts|Rules? \d+|Article \d+|IPC|BNS|CrPC)\b/;

/** Drops sentences that quote a law, unless the paper or the person named one. An RTI application must name its own Act. */
export function withoutInventedLaw(text: string, known: string, kind: Letter["kind"]): string {
  if (LAW.test(known)) return text;
  return splitSentences(text)
    .filter((sentence) => !LAW.test(kind === "rti" ? sentence.replace(/(Right to Information|RTI) Act/g, "") : sentence))
    .join(" ");
}

/** True when a translation kept every number and every blank. */
export function sameFacts(translated: string, original: string): boolean {
  const blanks = (text: string) => (text.match(/\[[^\]]+\]/g) ?? []).length;
  return blanks(translated) === blanks(original) && numbersSupported(translated, original) && numbersSupported(original, translated);
}
