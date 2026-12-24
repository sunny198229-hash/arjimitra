import { z } from "zod";
import { LANGUAGE_CODES } from "@/config/languages";
import { apiRoute } from "@/lib/api-route";
import { Known, LetterBody } from "@/lib/letter-request";
import { translateLetter, writeLetter } from "@/lib/sarvam/letter";

export const maxDuration = 120;

const Body = Known.extend({
  officeLanguage: z.enum(LANGUAGE_CODES),
  /** The English letter so far, when changing it */
  letter: LetterBody.nullable(),
  /** False when only the office's language changed */
  rewrite: z.boolean(),
});

export const POST = apiRoute(async (request) => {
  const { paper, said, language, officeLanguage, letter: previous, rewrite } = Body.parse(await request.json());
  const letter = previous && !rewrite ? previous : await writeLetter(paper, said, language, previous);
  const [office, own] = await Promise.all([
    translateLetter(letter, officeLanguage),
    officeLanguage === language ? null : translateLetter(letter, language),
  ]);
  return { letter, office, own: own ?? office };
});
