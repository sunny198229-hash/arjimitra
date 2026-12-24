import { apiRoute } from "@/lib/api-route";
import { Known } from "@/lib/letter-request";
import { planLetter } from "@/lib/sarvam/letter";

export const maxDuration = 120;

export const POST = apiRoute(async (request) => {
  const { paper, said, language } = Known.parse(await request.json());
  return planLetter(paper, said, language);
});
