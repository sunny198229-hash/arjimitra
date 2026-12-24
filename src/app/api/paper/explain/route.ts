import { z } from "zod";
import { LANGUAGE_CODES, type LanguageCode } from "@/config/languages";
import { apiRoute } from "@/lib/api-route";
import { AppError } from "@/lib/errors";
import { MAX_PAPER_CHARS, type Explanation } from "@/lib/paper";
import { SAMPLE_NOTICE_IDS, SAMPLE_NOTICES, type SampleNotice } from "@/lib/samples";
import { readLines } from "@/lib/sarvam/documents";
import { explainPaper } from "@/lib/sarvam/explain";

export const maxDuration = 120;

const Body = z.union([
  z.object({ jobId: z.uuid(), language: z.enum(LANGUAGE_CODES) }),
  z.object({ sample: z.enum(SAMPLE_NOTICE_IDS), language: z.enum(LANGUAGE_CODES) }),
]);

export const POST = apiRoute(async (request) => {
  const body = Body.parse(await request.json());
  if ("sample" in body) return { explanation: await explainSample(body.sample, body.language), lines: SAMPLE_NOTICES[body.sample], partial: false };
  const { lines, partial } = await readLines(body.jobId);
  if (lines.join("\n").length > MAX_PAPER_CHARS) throw new AppError("paper_too_large");
  return { explanation: await explainPaper(lines, body.language), lines, partial };
}, 10);

// Samples never change, so one live explanation per language is reused while this server instance runs.
const explained = new Map<string, Promise<Explanation>>();

function explainSample(sample: SampleNotice, language: LanguageCode): Promise<Explanation> {
  const key = `${sample} ${language}`;
  const known = explained.get(key);
  if (known) return known;
  const fresh = explainPaper([...SAMPLE_NOTICES[sample]], language);
  explained.set(key, fresh);
  fresh.catch(() => explained.delete(key));
  return fresh;
}
