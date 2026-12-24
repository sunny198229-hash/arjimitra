import type { FieldKind, FormField } from "./form-values";
import { findSource } from "./paper";

/** What the model read from a blank form, before it is checked. */
export type ReadField = { label: string; line: number; kind: FieldKind; optional: boolean; options: string[] };

const MAX_FIELDS = 30;

// The app never asks for these. They stay on the paper, for the person to write by hand.
const PRIVATE =
  /aadha?ar|uidai|आधार|\b(pan|voter|passport|ration)\b.*\b(no|number|card|id)\b|\bpan\b|passport|\b(account|a\/c|card|cvv|ifsc|otp|password)\b.*\b(no|number)\b|\b(a\/c|cvv|otp|password|mpin|upi)\b|खाता (संख्या|क्रमांक|नंबर)/i;
// Boxes that are not details to fill.
const NOT_A_DETAIL = /signature|thumb|office use|photograph|^form (no|number)\b|capital letters|^date$|हस्ताक्षर|स्वाक्षरी/i;

// The model often calls everything plain text. These words on the form say which check an answer needs.
const KIND_WORDS: [FieldKind, RegExp][] = [
  ["pin", /\bpin ?code\b|\bpostal code\b|पिन ?कोड/i],
  ["mobile", /\b(mobile|phone)\b(?!.*\b(company|model)\b)|मोबाइल|मोबाईल/i],
  ["email", /\be-?mail\b|ईमेल/i],
  ["date", /\bdate\b|\bdd ?\/ ?mm\b|जन्म ?तिथि|जन्मतिथि|जन्मतारीख|दिनांक/i],
];
const OPTIONAL = /\boptional\b|\bif any\b/i;
const BOX = /[☐□▢◻◯○]|\[\s?\]|\(\s\)/;

/** The answers printed beside empty boxes: "Gender: ☐ Male ☐ Female". */
function boxes(line: string): string[] {
  return line.split(new RegExp(BOX, "g")).slice(1).map((text) => text.replace(/[|.…_\s]+$/, "").trim());
}

/** "HEAD OF FAMILY" alone on its line is the title of a part, not a detail. */
const isHeading = (label: string, line: string) => line.replace(/[^\p{L}]/gu, "") === label.replace(/[^\p{L}]/gu, "") && /\p{Lu}/u.test(line) && !/\p{Ll}/u.test(line) && !/[:_.…☐□|]/.test(line);

/** Keeps only fields whose label is really printed on the form, and sets aside the ones the app must not ask for. */
export function checkFields(read: ReadField[], lines: string[]): { fields: FormField[]; byHand: string[] } {
  const fields: FormField[] = [];
  const byHand: string[] = [];
  const seen = new Set<string>();
  for (const { label: raw, line, kind, optional, options } of read) {
    const label = raw.replace(/[\s:_.|-]+$/, "").replace(/^\d{1,2}[.)]\s+/, "").replace(/\s+/g, " ").trim().slice(0, 100);
    const key = label.toLowerCase();
    if (!label || seen.has(key) || NOT_A_DETAIL.test(label)) continue;
    const source = findSource(label, line, lines);
    if (!source || isHeading(label, source)) continue;
    seen.add(key);
    if (PRIVATE.test(label)) byHand.push(label);
    else if (fields.length < MAX_FIELDS) {
      const printed = boxes(source);
      const choices = [...new Set((printed.length > 1 ? printed : options).map((o) => o.trim().slice(0, 60)).filter(Boolean))];
      // A choice needs answers to choose from.
      const named = KIND_WORDS.find(([, words]) => words.test(label))?.[0] ?? "text";
      const wanted = printed.length > 1 ? "choice" : kind === "text" ? named : kind;
      const usable: FieldKind = wanted === "choice" && choices.length < 2 ? named : wanted;
      fields.push({
        id: `f${fields.length + 1}`,
        label,
        kind: usable,
        ...(optional || OPTIONAL.test(label) ? { optional: true } : {}),
        ...(usable === "choice" ? { options: choices.map((value) => ({ value })) } : {}),
        ...(usable === "date" && /birth|dob|जन्म/i.test(label) ? { past: true } : {}),
      });
    }
  }
  return { fields, byHand };
}
