import type { z } from "zod";

/** Parses a model reply that should be JSON. Returns null when it is not valid for the schema. */
export function parseStructured<T>(schema: z.ZodType<T>, content: string | null | undefined): T | null {
  if (!content) return null;
  const json = content.trim().replace(/^```(?:json)?\s*|\s*```$/g, "");
  try {
    const result = schema.safeParse(JSON.parse(json));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}
