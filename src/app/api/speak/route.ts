import { z } from "zod";
import { LANGUAGE_CODES } from "@/config/languages";
import { apiRoute } from "@/lib/api-route";
import { AppError } from "@/lib/errors";
import { sanitizeForTTS } from "@/lib/audio/tts-sanitizer";
import { speak } from "@/lib/sarvam/speech";
import { translateFormal } from "@/lib/sarvam/translate";

export const maxDuration = 60;

const Body = z.object({
  text: z.string().trim().min(1),
  language: z.enum(LANGUAGE_CODES),
  /** A language the user chose to hear instead. The text is translated into it first. */
  speakIn: z.enum(LANGUAGE_CODES).optional(),
});

export const POST = apiRoute(async (request) => {
  const { text, language, speakIn = language } = Body.parse(await request.json());
  if (text.length > 5000) throw new AppError("text_too_long");
  // Only pictures or signs: there is nothing to say, so nothing is asked of the voice.
  if (!sanitizeForTTS(text, language)) return { audio: [] };
  return { audio: await speak(sanitizeForTTS(await translateFormal(text, language, speakIn), speakIn), speakIn) };
});
