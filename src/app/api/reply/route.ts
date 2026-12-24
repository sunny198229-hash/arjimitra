import { z } from "zod";
import { LANGUAGE_CODES } from "@/config/languages";
import { maskAadhaar } from "@/lib/aadhaar";
import { apiRoute } from "@/lib/api-route";
import { AppError } from "@/lib/errors";
import { replyTo } from "@/lib/sarvam/chat";

export const maxDuration = 120;

const Body = z.object({ text: z.string().trim().min(1).transform(maskAadhaar), language: z.enum(LANGUAGE_CODES) });

export const POST = apiRoute(async (request) => {
  const { text, language } = Body.parse(await request.json());
  if (text.length > 1000) throw new AppError("text_too_long");
  return { reply: await replyTo(text, language) };
});
