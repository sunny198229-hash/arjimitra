import type { FormDefinition } from "./forms";
import { letterText, type Letter } from "./letter";

/** Longer links are cut off or refused by WhatsApp. */
export const MAX_WHATSAPP_CHARS = 1800;
const ENDING = "\n…";

/** Copies text. Older phones and pages without focus refuse the first way, so there is a second. */
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return copyWithField(text);
  }
}

function copyWithField(text: string): boolean {
  const focused = document.activeElement;
  const field = document.createElement("textarea");
  field.value = text;
  field.readOnly = true;
  field.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;opacity:0";
  document.body.append(field);
  try {
    field.focus({ preventScroll: true });
    field.select();
    field.setSelectionRange(0, text.length);
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    field.remove();
    if (focused instanceof HTMLElement) focused.focus({ preventScroll: true });
  }
}

/** Saves a file without leaving the page or moving the focus. */
export function downloadFile(blob: Blob, name: string): void {
  const link = document.createElement("a");
  link.style.display = "none";
  link.href = URL.createObjectURL(blob);
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

/** Cuts at the end of a line, and never inside a letter or an emoji. */
export function shorten(text: string, max = MAX_WHATSAPP_CHARS): string {
  if (text.length <= max) return text;
  const kept = text.slice(0, max - ENDING.length).replace(/[\uD800-\uDBFF]$/, "");
  const line = kept.lastIndexOf("\n");
  return (line > max / 2 ? kept.slice(0, line) : kept).trimEnd() + ENDING;
}

export const whatsAppUrl = (message: string): string => `https://wa.me/?text=${encodeURIComponent(shorten(message))}`;

/** A short form of a filled form, for a chat. */
export function formMessage(form: FormDefinition, values: Record<string, string>): string {
  const filled = form.fields.filter((field) => values[field.id]);
  const missing = form.fields.filter((field) => !field.optional && !values[field.id]);
  return shorten(
    [
      `*${form.title}*`,
      form.office,
      "",
      ...filled.map((field) => `${field.label}: ${values[field.id]}`),
      ...(missing.length ? ["", `Still missing: ${missing.map((field) => field.label).join(", ")}`] : []),
      "",
      "Prepared with ArjiMitra. Please check every detail.",
    ]
      .filter((line, i, all) => line || all[i - 1])
      .join("\n"),
  );
}

export const letterMessage = (letter: Letter): string => shorten(letterText(letter));
