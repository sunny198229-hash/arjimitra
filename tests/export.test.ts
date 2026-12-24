import { describe, expect, it, vi } from "vitest";
import { copyToClipboard, formMessage, MAX_WHATSAPP_CHARS, shorten, whatsAppUrl } from "@/lib/export";
import { sampleForm } from "@/lib/forms";

const messageIn = (url: string) => new URL(url).searchParams.get("text")!;

describe("WhatsApp", () => {
  it("keeps every sign and script in the address", () => {
    const text = "PIN: 411038 & ₹4,850 + 100% #1?\nरमेश पाटील\nرمیش 😂";
    expect(whatsAppUrl(text).startsWith("https://wa.me/?text=")).toBe(true);
    expect(messageIn(whatsAppUrl(text))).toBe(text);
  });

  it("cuts long messages at a line, under the limit", () => {
    const long = Array.from({ length: 200 }, (_, i) => `Line ${i} of the form`).join("\n");
    const kept = messageIn(whatsAppUrl(long));
    expect(kept.length).toBeLessThanOrEqual(MAX_WHATSAPP_CHARS);
    expect(kept).toMatch(/of the form\n…$/);
  });

  it("never cuts an emoji in half", () => {
    for (const max of [50, 51, 52, 53]) expect(() => encodeURIComponent(shorten("😂".repeat(100), max))).not.toThrow();
  });

  it("names what is still missing, without the optional details", () => {
    const message = formMessage(sampleForm("bank"), { name: "Ramesh Patil" });
    expect(message).toContain("Full Name: Ramesh Patil");
    expect(message).toMatch(/Still missing: .*PIN Code/);
    expect(message).not.toContain("Email");
  });
});

describe("copyToClipboard", () => {
  it("uses the clipboard, then a hidden field, and says when neither works", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    expect(await copyToClipboard("text")).toBe(true);

    writeText.mockRejectedValue(new Error("not focused"));
    const field = { style: {}, focus() {}, select() {}, setSelectionRange() {}, remove: vi.fn(), value: "" };
    const execCommand = vi.fn().mockReturnValue(true);
    vi.stubGlobal("HTMLElement", class {});
    vi.stubGlobal("document", { createElement: () => field, body: { append() {} }, activeElement: null, execCommand });
    expect(await copyToClipboard("spare")).toBe(true);
    expect(field.value).toBe("spare");
    expect(field.remove).toHaveBeenCalled();

    execCommand.mockReturnValue(false);
    expect(await copyToClipboard("spare")).toBe(false);
    vi.stubGlobal("navigator", {});
    execCommand.mockReturnValue(true);
    expect(await copyToClipboard("old phone")).toBe(true);
    vi.unstubAllGlobals();
  });
});
