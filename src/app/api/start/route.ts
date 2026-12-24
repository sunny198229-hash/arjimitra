import { z } from "zod";
import { LANGUAGE_CODES } from "@/config/languages";
import { maskAadhaar } from "@/lib/aadhaar";
import { apiRoute } from "@/lib/api-route";
import { chooseTask } from "@/lib/sarvam/letter";

export const maxDuration = 60;

const Body = z.object({ text: z.string().trim().min(1).max(1500).transform(maskAadhaar), language: z.enum(LANGUAGE_CODES) });

export const POST = apiRoute(async (request) => {
  const { text, language } = Body.parse(await request.json());
  return { task: await chooseTask(text, language) };
});
