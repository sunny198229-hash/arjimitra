import "server-only";
import { z } from "zod";
import { LANGUAGE_CODES } from "@/config/languages";
import { maskAadhaar } from "./aadhaar";
import { LETTER_KINDS, MAX_SAID } from "./letter";
import { MAX_LINE_CHARS, MAX_PAPER_CHARS } from "./paper";

const line = z.string().max(4000);
const lines = z.array(line).max(20);

export const LetterBody = z.object({
  kind: z.enum(LETTER_KINDS),
  date: line,
  to: lines,
  subject: line,
  greeting: line,
  body: lines,
  closing: line,
  sender: lines,
});

/** What is known so far: the lines of a paper, if there is one, and what the person said. */
export const Known = z.object({
  paper: z.array(z.string().max(MAX_LINE_CHARS)).refine((paper) => paper.join("\n").length <= MAX_PAPER_CHARS),
  said: z.array(z.object({ question: z.string().max(500), answer: z.string().max(1500).transform(maskAadhaar) })).min(1).max(MAX_SAID),
  language: z.enum(LANGUAGE_CODES),
});
