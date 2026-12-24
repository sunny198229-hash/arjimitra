import type { Explanation } from "./paper";

/** What a letter takes over from an explained paper. Only what the paper really says. */
export type Carried = { sender?: string; issue?: string; reference?: string; amount?: string; lastDate?: string };

const LABEL =
  /(?:\b(?:reference|ref|consumer|customer|account|a\/c|bill|notice|application|case|receipt|connection)\b|संदर्भ|ग्राहक|उपभोक्ता|खाता|खाते|बिल|सूचना|नोटिस)[^:\d]{0,30}?(?:\b(?:no|number|id)\b\.?|नंबर|संख्या|क्रमांक|क्र\.?|सं\.?)\s*[:.-]?\s*([\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N}/-]{2,39})/iu;

/** The consumer or account number comes before the number of the notice itself: offices ask for that one. */
export function findReference(lines: string[]): string | undefined {
  const found = lines.flatMap((line) => {
    const number = LABEL.exec(line)?.[1];
    // Hidden Aadhaar numbers and plain words are not references.
    return number && /\p{Nd}/u.test(number) && !/^X{4}/.test(number) ? [{ line, number }] : [];
  });
  return (found.find(({ line }) => /consumer|customer|account|उपभोक्ता|ग्राहक|खाता|खाते/i.test(line)) ?? found[0])?.number;
}

export function carriedFrom(explanation: Explanation, lines: string[]): Carried {
  const facts = {
    sender: explanation.sender?.text,
    issue: explanation.about,
    reference: findReference(lines),
    amount: explanation.amount?.text,
    lastDate: explanation.lastDate?.text,
  };
  return Object.fromEntries(Object.entries(facts).filter(([, value]) => value));
}
