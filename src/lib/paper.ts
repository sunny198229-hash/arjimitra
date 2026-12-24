import { maskAadhaar, toAsciiDigits } from "./aadhaar";
import { findTricks, refusesOtp } from "./scam-words";
import { splitSentences, splitText } from "./split-text";

export const SCAM_KINDS = ["otp", "upi", "arrest"] as const;
/** The model looks for the first three. "cutoff" is found only by our own search. */
export type ScamKind = (typeof SCAM_KINDS)[number] | "cutoff";

/** Something the paper says, with the line it was read from. */
export type Fact = { text: string; source: string };

export type Explanation = {
  about: string;
  sender: Fact | null;
  wants: Fact[];
  lastDate: Fact | null;
  amount: Fact | null;
  next: string[];
  scam: { kind: ScamKind; source: string }[];
};

export type PaperAnswer = { inPaper: boolean; answer: string; sources: string[] };

/** Most text the app reads from one paper, and the longest line it shows as a source. */
export const MAX_PAPER_CHARS = 60_000;
export const MAX_LINE_CHARS = 200;

type Block = { text?: string; layout_tag?: string; reading_order?: number };
type Page = { page_num?: number; blocks?: Block[] };

// Text for these is a description written by the reader, not words on the paper.
const PICTURE = /^(image|photograph|chart|diagram|advertisement)$/;

/** Turns parsed pages into short lines in reading order, with Aadhaar numbers masked. */
export function pagesToLines(pages: Page[]): string[] {
  return [...pages]
    .sort((a, b) => (a.page_num ?? 0) - (b.page_num ?? 0))
    .flatMap((page) => [...(page.blocks ?? [])].sort((a, b) => (a.reading_order ?? 0) - (b.reading_order ?? 0)))
    .filter((block) => block.text && !PICTURE.test(block.layout_tag ?? ""))
    .flatMap((block) => joinWrapped(blockLines(block.text!)))
    .flatMap((line) => splitSentences(maskAadhaar(line)))
    .flatMap((sentence) => splitText(sentence, MAX_LINE_CHARS));
}

/** A line that starts with a small letter carries on the sentence above it. */
function joinWrapped(lines: string[]): string[] {
  const joined: string[] = [];
  for (const line of lines) {
    const above = joined.at(-1);
    if (above && /^\p{Ll}/u.test(line) && !/[.?!:|।]$/.test(above)) joined[joined.length - 1] = `${above} ${line}`;
    else joined.push(line);
  }
  return joined;
}

function blockLines(text: string): string[] {
  const plain = text
    .replace(/<table[\s\S]*?<\/table>/gi, (table) => `\n${table.replace(/\s*\n\s*/g, " ")}\n`)
    .replace(/<\/t[dh]>\s*(?=<t[dh])/gi, " | ")
    .replace(/<\/(tr|p|div|li|h\d)>|<br\s*\/?>/gi, "\n")
    .replace(/<\/?[a-z][^>]*>/gi, "")
    .replace(/&(nbsp|amp|lt|gt|quot|#39);/g, (_all, name: string) => ENTITIES[name]!);
  return plain
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter((line) => /[\p{L}\p{N}]/u.test(line));
}

const ENTITIES: Record<string, string> = { nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'" };

/** Every number in the text, so "₹२,४००.००" and "2400" compare equal. */
export function numbersIn(text: string): string[] {
  const plain = toAsciiDigits(text)
    .replace(/(?<=\d),(?=\d)/g, "")
    .replace(/(?<=\d)\.0+(?!\d)/g, "");
  return (plain.match(/\d+/g) ?? []).map((n) => n.replace(/^0+(?=\d)/, ""));
}

// The model works in English, so a number spelled out in words is always English.
const SPELLED_NUMBER =
  /\b(eleven|twelve|(thir|four|fif|six|seven|eigh|nine)teen|(twen|thir|for|fif|six|seven|eigh|nine)ty|hundred|thousand|lakh|crore)\b/i;

/** Numbers in words cannot be compared with the paper, so they are not trusted unless the paper uses words too. */
export function hidesNumber(text: string, source = ""): boolean {
  return SPELLED_NUMBER.test(text) && !SPELLED_NUMBER.test(source);
}

/** True when every number in `text` is also in `source`. "2027" may be written "27". */
export function numbersSupported(text: string, source: string): boolean {
  const known = new Set(numbersIn(source));
  return numbersIn(text).every((n) => known.has(n) || (/^20\d\d$/.test(n) && known.has(String(Number(n.slice(2))))));
}

/** Finds the line that really contains the quoted words. The model's line number is only a hint. */
export function findSource(quote: string, lineNumber: number, lines: string[]): string | null {
  const wanted = comparable(quote);
  if (!wanted) return null;
  const hinted = lines[lineNumber - 1];
  if (hinted && comparable(hinted).includes(wanted)) return hinted;
  const found = lines.find((line) => comparable(line).includes(wanted));
  if (found) return found;
  // The words may run over several lines. Show all of them, so the source is never half a sentence.
  for (let size = 2; size <= 4; size++) {
    for (let i = 0; i + size <= lines.length; i++) {
      const joined = lines.slice(i, i + size).join(" ");
      if (comparable(joined).includes(wanted)) return joined;
    }
  }
  // The quote may skip words between lines. Use the longest whole line inside it.
  const inside = lines.filter((line) => comparable(line).length >= 10 && wanted.includes(comparable(line)));
  return inside.sort((a, b) => b.length - a.length)[0] ?? null;
}

function comparable(text: string): string {
  return toAsciiDigits(text)
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}@₹]+/gu, " ")
    .trim();
}

/**
 * Picks one answer from several readings of the same paper. The most common one wins.
 * Every fact here was already found in the paper, so one reading is enough to report it:
 * wrongly saying "This paper does not say" could make someone miss a deadline.
 */
export function agreeOn(facts: (Fact | null)[]): Fact | null {
  const votes = new Map<string, { fact: Fact; count: number }>();
  for (const fact of facts) {
    if (!fact) continue;
    const key = numbersIn(fact.text).join(" ") || fact.source;
    const vote = votes.get(key) ?? { fact, count: 0 };
    vote.count++;
    votes.set(key, vote);
  }
  return [...votes.values()].reduce<{ fact: Fact; count: number } | null>((best, v) => (best && best.count >= v.count ? best : v), null)?.fact ?? null;
}

/** "Never share your OTP" is good advice, not a request for one. */
export function isSafetyWarning(line: string): boolean {
  return OTP_WARNING.test(line) || refusesOtp(line);
}

/** Removes "You can see this on line 13": the person never sees our line numbers. */
export function withoutLineMentions(answer: string): string {
  const mention = /[\s,(]*\b(?:(?:on|in|at|from|see|per)\s+)?lines?\s+\d+(?:\s*(?:,|and|to|-)\s*\d+)*\)?/gi;
  const kept = splitSentences(answer).filter((sentence) => sentence.search(mention) < 0);
  return kept.length ? kept.join(" ") : answer.replace(mention, "").trim();
}

/** Removes sentences that contain a number, because they have no source line beside them. */
export function withoutNumbers(text: string): string {
  return (text.match(/[^.?!।۔]+[.?!।۔]*\s*/gu) ?? [])
    .filter((sentence) => !/\p{Nd}/u.test(sentence) && !hidesNumber(sentence))
    .join("")
    .trim();
}

const PERSONAL_UPI =
  /[\w.-]{2,}@(ybl|ibl|axl|ok(axis|hdfcbank|sbi|icici)|paytm|pt(sbi|yes|axis|hdfc)|upi|apl|yapl|wa(icici|axis|hdfcbank|sbi)|freecharge|jupiteraxis|fam)(?!\.?\w)/i;
const OTP_WARNING = /\b(never|do not|don't)\s+(share|give|tell|disclose|reveal)\b/i;

/** Joins the signs the model found with our own search, one per kind. A paper can talk a model out of a warning, but not this. */
export function scamSigns(found: { kind: ScamKind; quote: string; line: number }[], lines: string[]): Explanation["scam"] {
  const signs = new Map<ScamKind, string>();
  for (const { kind, quote, line } of found) {
    const source = findSource(quote, line, lines);
    if (!source || signs.has(kind) || (kind === "otp" && isSafetyWarning(source))) continue;
    signs.set(kind, source);
  }
  const upi = lines.find((line) => PERSONAL_UPI.test(line));
  if (upi && !signs.has("upi")) signs.set("upi", upi);
  for (const { kind, source } of findTricks(lines)) if (!signs.has(kind)) signs.set(kind, source);
  return [...signs].map(([kind, source]) => ({ kind, source }));
}
