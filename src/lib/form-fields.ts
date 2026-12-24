import type { FieldKind, FormField } from "./form-values";
import { findSource } from "./paper";

/** What the model read from a blank form, before it is checked. */
export type ReadField = { label: string; line: number; kind: FieldKind; optional: boolean; options: string[] };

const MAX_FIELDS = 30;

// The app never asks for these. They stay on the paper, for the person to write by hand.
const PRIVATE =
  /aadha?ar|uidai|आधार|\b(pan|voter|passport|ration)\b.*\b(no|number|card|id)\b|\bpan\b|passport|\b(account|a\/c|card|cvv|ifsc|otp|password)\b.*\b(no|number)\b|\b(a\/c|cvv|otp|password|mpin|upi)\b|खाता (संख्या|क्रमांक|नंबर)/i;
// Boxes that are not details to fill.
const NOT_A_DETAIL = /signature|thumb|office use|photograph|हस्ताक्षर|स्वाक्षरी/i;

/** Keeps only fields whose label is really printed on the form, and sets aside the ones the app must not ask for. */
export function checkFields(read: ReadField[], lines: string[]): { fields: FormField[]; byHand: string[] } {
  const fields: FormField[] = [];
  const byHand: string[] = [];
  const seen = new Set<string>();
  for (const { label: raw, line, kind, optional, options } of read) {
    const label = raw.replace(/[\s:_.-]+$/, "").replace(/\s+/g, " ").trim().slice(0, 100);
    const key = label.toLowerCase();
    if (!label || seen.has(key) || NOT_A_DETAIL.test(label) || !findSource(label, line, lines)) continue;
    seen.add(key);
    if (PRIVATE.test(label)) byHand.push(label);
    else if (fields.length < MAX_FIELDS) {
      const choices = [...new Set(options.map((o) => o.trim().slice(0, 60)).filter(Boolean))];
      // A choice needs answers to choose from.
      const usable: FieldKind = kind === "choice" && choices.length < 2 ? "text" : kind;
      fields.push({
        id: `f${fields.length + 1}`,
        label,
        kind: usable,
        ...(optional ? { optional } : {}),
        ...(usable === "choice" ? { options: choices.map((value) => ({ value })) } : {}),
        ...(usable === "date" && /birth|dob|जन्म/i.test(label) ? { past: true } : {}),
      });
    }
  }
  return { fields, byHand };
}
