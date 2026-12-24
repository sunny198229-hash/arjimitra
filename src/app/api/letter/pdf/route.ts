import { z } from "zod";
import { LANGUAGE_CODES } from "@/config/languages";
import { apiRoute } from "@/lib/api-route";
import { letterPdf } from "@/lib/letter-pdf";
import { LetterBody } from "@/lib/letter-request";

export const maxDuration = 60;

const Body = z.object({ letter: LetterBody, language: z.enum(LANGUAGE_CODES) });

export const POST = apiRoute(async (request) => {
  const { letter, language } = Body.parse(await request.json());
  const pdf = await letterPdf(letter, language);
  return new Response(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf", "Cache-Control": "no-store" } });
}, 10);
