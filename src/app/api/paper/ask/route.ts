import { z } from "zod";
import { LANGUAGE_CODES } from "@/config/languages";
import { maskAadhaar } from "@/lib/aadhaar";
import { apiRoute } from "@/lib/api-route";
import { AppError } from "@/lib/errors";
import { MAX_LINE_CHARS, MAX_PAPER_CHARS } from "@/lib/paper";
import { askPaper } from "@/lib/sarvam/explain";

export const maxDuration = 120;

const Body = z.object({
  lines: z.array(z.string().max(MAX_LINE_CHARS)).min(1),
  question: z.string().trim().min(1).transform(maskAadhaar),
  history: z.array(z.object({ question: z.string().max(1000), answer: z.string().max(3000) })).max(4),
  language: z.enum(LANGUAGE_CODES),
});

export const POST = apiRoute(async (request) => {
  const { lines, question, history, language } = Body.parse(await request.json());
  if (lines.join("\n").length > MAX_PAPER_CHARS) throw new AppError("paper_too_large");
  if (question.length > 1000) throw new AppError("text_too_long");
  return askPaper(lines, question, history, language);
});
