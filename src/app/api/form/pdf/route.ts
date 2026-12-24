import { z } from "zod";
import { apiRoute } from "@/lib/api-route";
import { formPdf } from "@/lib/letter-pdf";
import { maskAadhaar } from "@/lib/aadhaar";

export const maxDuration = 60;

const text = z.string().max(300);

const Body = z.object({
  office: text,
  title: text,
  subtitle: text,
  /** Whether the person's own language is written right to left */
  rtl: z.boolean(),
  rows: z.array(z.object({ label: text, own: text, value: text.transform(maskAadhaar) })).min(1).max(40),
  attachments: z.array(text).max(20),
  byHand: z.array(text).max(40),
});

export const POST = apiRoute(async (request) => {
  const pdf = await formPdf(Body.parse(await request.json()));
  return new Response(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf", "Cache-Control": "no-store" } });
}, 10);
