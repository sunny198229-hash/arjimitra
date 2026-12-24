import "server-only";
import { z } from "zod";
import { getLanguage, type LanguageCode } from "../../config/languages";
import { AppError } from "../errors";
import { callSarvam, sarvam } from "./call";
import { parseStructured } from "./structured";
import { translateFormal } from "./translate";

/** People mix languages in every part of India, and many type their own language in English letters. */
export const MIXED = [
  "They may speak or type any Indian language mixed with English, in its own script or in English letters.",
  "For example: 'majha water bill jast alay' (Marathi: my water bill is too high), 'amar electricity bill beshi esheche' (Bengali: my electricity bill is too high), 'enna electricity bill romba jaasthi' (Tamil: my electricity bill is too high), 'mera form kahan jama karna hai' (Hindi: where do I submit my form).",
  "Understand the meaning whatever the spelling, and never remark on how they write.",
].join(" ");

type Message = { role: "system" | "user" | "assistant"; content: string };

/** Asks sarvam-105b for JSON matching `schema`. Tries again up to twice, because it sometimes leaves fields empty. */
export async function chatStructured<T>(name: string, schema: z.ZodType<T>, messages: Message[]): Promise<T> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const response = await callSarvam("chat", 45, (options) =>
      sarvam().chat.completionsV2(
        {
          model: "sarvam-105b",
          messages,
          temperature: 0.3,
          reasoning_effort: "low",
          // Reasoning tokens count toward this. 4096 is the most a starter plan allows.
          max_tokens: 4096,
          stream: false,
          response_format: {
            type: "json_schema",
            json_schema: { name, strict: true, schema: z.toJSONSchema(schema) as Record<string, unknown> },
          },
        },
        options,
      ),
    );
    const choice = response.choices[0];
    const parsed = choice?.finish_reason === "length" ? null : parseStructured(schema, choice?.message.content);
    if (parsed) return parsed;
    console.warn(JSON.stringify({ sarvam: true, service: "chat", invalid: name, attempt, finish: choice?.finish_reason }));
  }
  throw new AppError("service");
}

const Reply = z.object({ reply: z.string().trim().min(1).max(1500) });

/** Short conversational answer in the user's language. */
export async function replyTo(text: string, code: LanguageCode): Promise<string> {
  const language = getLanguage(code);
  // Assamese and Urdu: translate in, answer in English, translate back.
  const input = language.chat ? text : await translateFormal(text, code, "en-IN");
  const answerIn = code === "hinglish" ? "Hinglish: everyday spoken Hindi with common English words, written only in English letters" : language.chat ? `${language.name}, in its own script` : "English";
  const { reply } = await chatStructured("reply", Reply, [
    {
      role: "system",
      content: [
        "You are ArjiMitra, a helpful person at a service counter in India who helps people with papers, forms and letters.",
        MIXED,
        `Answer in ${answerIn}. Write the way people really speak, warm and simple. Keep the English office words everyone uses, such as bill, meter, form, PIN code, OTP, bank, receipt and notice, instead of textbook words.`,
        "Use at most three short, simple sentences that are easy to follow when heard aloud. No markdown, lists or emoji.",
        "Never invent facts, dates, amounts, rules or addresses. If you do not know, say so.",
        "Never ask for an OTP, PIN or password.",
        'Return JSON: {"reply": "..."}.',
      ].join("\n"),
    },
    { role: "user", content: input },
  ]);
  return language.chat ? reply : translateFormal(reply, "en-IN", code);
}
