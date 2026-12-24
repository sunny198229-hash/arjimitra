import { z } from "zod";
import { LANGUAGE_CODES } from "@/config/languages";
import { apiRoute } from "@/lib/api-route";
import { AppError } from "@/lib/errors";
import { MAX_PAPER_CHARS } from "@/lib/paper";
import { readLines } from "@/lib/sarvam/documents";
import { readForm } from "@/lib/sarvam/form";

export const maxDuration = 120;

const Body = z.object({ jobId: z.uuid(), language: z.enum(LANGUAGE_CODES) });

export const POST = apiRoute(async (request) => {
  const { jobId, language } = Body.parse(await request.json());
  const { lines } = await readLines(jobId);
  if (lines.join("\n").length > MAX_PAPER_CHARS) throw new AppError("paper_too_large");
  return readForm(lines, language);
}, 10);
