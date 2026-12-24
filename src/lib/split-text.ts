// Sentence ends in the scripts we support: Latin, Devanagari danda, Urdu.
const SENTENCE_END = /[.?!।॥۔؟]+["'”’)]*(?=\s)|\n+/gu;
// A full stop after these is not the end of a sentence ("Rs. 500").
const ABBREVIATION = /(?:^|[\s(])(?:Rs|Dr|Mr|Mrs|Ms|No|Nos|Shri|Smt|St|Sr|Jr|रु|डॉ|श्री)\.$/u;

/** Splits text into pieces of at most `max` characters, at sentence ends where possible. */
export function splitText(text: string, max: number): string[] {
  if (max < 1) throw new RangeError("max must be at least 1");
  const chunks: string[] = [];
  let rest = text.trim();
  while (rest.length > max) {
    const cut = sentenceCut(rest, max) || spaceCut(rest, max) || characterCut(rest, max);
    chunks.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) chunks.push(rest);
  return chunks;
}

/** Splits text into its sentences. */
export function splitSentences(text: string): string[] {
  const sentences: string[] = [];
  let from = 0;
  for (const match of text.matchAll(SENTENCE_END)) {
    const end = match.index + match[0].length;
    if (ABBREVIATION.test(text.slice(from, end))) continue;
    sentences.push(text.slice(from, end).trim());
    from = end;
  }
  return [...sentences, text.slice(from).trim()].filter(Boolean);
}

function sentenceCut(text: string, max: number): number {
  let cut = 0;
  for (const match of text.matchAll(SENTENCE_END)) {
    const end = match.index + match[0].length;
    if (end > max) break;
    if (!ABBREVIATION.test(text.slice(0, end))) cut = end;
  }
  return cut;
}

function spaceCut(text: string, max: number): number {
  return Math.max(0, text.slice(0, max + 1).search(/\s\S*$/u));
}

/** Last resort for one very long word: never cut a letter away from its vowel sign. */
function characterCut(text: string, max: number): number {
  let cut = 0;
  for (const { index, segment } of new Intl.Segmenter().segment(text.slice(0, max * 2))) {
    if (index + segment.length > max) break;
    cut = index + segment.length;
  }
  return cut || max;
}

/** Right-to-left text would show "88 4512" as "4512 88". Invisible marks keep the groups of a number in order. */
export function keepNumberOrder(text: string): string {
  return withoutOrderMarks(text).replace(/\d[\d,./-]*(?: \d[\d,./-]*)+/g, "\u2066$&\u2069");
}

export function withoutOrderMarks(text: string): string {
  return text.replace(/[\u2066\u2069]/g, "");
}
