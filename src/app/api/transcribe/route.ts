import { z } from "zod";
import { LANGUAGE_CODES } from "@/config/languages";
import { apiRoute } from "@/lib/api-route";
import { AppError } from "@/lib/errors";
import { transcribe } from "@/lib/sarvam/speech";

export const maxDuration = 60;

// 28 seconds of speech is well under this in every format browsers record.
const MAX_BYTES = 3 * 1024 * 1024;

export const POST = apiRoute(async (request) => {
  if (Number(request.headers.get("content-length")) > MAX_BYTES + 10_000) throw new AppError("audio_too_long");
  const form = await request.formData();
  const language = z.enum(LANGUAGE_CODES).parse(form.get("language"));
  const audio = z.instanceof(Blob).parse(form.get("audio"));
  if (audio.size > MAX_BYTES) throw new AppError("audio_too_long");
  if (audio.size === 0) throw new AppError("no_speech");
  return { transcript: await transcribe(audio, language) };
});
