import { describe, expect, it } from "vitest";
import { splitSentences, splitText } from "@/lib/split-text";

const squash = (s: string) => s.replace(/\s+/g, "");

describe("splitSentences", () => {
  it("splits at sentence ends but not after Rs.", () => {
    expect(splitSentences("Pay Rs. 500.50 now. Call us. Thanks")).toEqual(["Pay Rs. 500.50 now.", "Call us.", "Thanks"]);
    expect(splitSentences("आज भरें। कल नहीं।")).toEqual(["आज भरें।", "कल नहीं।"]);
  });
});

describe("splitText", () => {
  it("leaves short text alone and drops empty text", () => {
    expect(splitText(" Hello. ", 100)).toEqual(["Hello."]);
    expect(splitText("  ", 100)).toEqual([]);
  });

  it("cuts at sentence ends in Hindi, Urdu and English", () => {
    expect(splitText("यह बिल है। कल भरें।", 14)).toEqual(["यह बिल है।", "कल भरें।"]);
    expect(splitText("یہ بل ہے۔ کل ادا کریں۔", 14)).toEqual(["یہ بل ہے۔", "کل ادا کریں۔"]);
    expect(splitText("Pay now. Call us.", 12)).toEqual(["Pay now.", "Call us."]);
  });

  it("does not treat Rs. or a decimal point as a sentence end", () => {
    expect(splitText("Bill is due. Pay Rs. 500 today", 22)).toEqual(["Bill is due.", "Pay Rs. 500 today"]);
    expect(splitText("Total 1234.50 only", 14)).toEqual(["Total 1234.50", "only"]);
  });

  it("falls back to spaces, then to whole letters", () => {
    expect(splitText("one two three", 8)).toEqual(["one two", "three"]);
    const word = "कि".repeat(10);
    const parts = splitText(word, 5);
    expect(parts.every((p) => p.length <= 5 && p.startsWith("क"))).toBe(true);
    expect(parts.join("")).toBe(word);
  });

  it.each([1000, 2000, 2500])("stays within %i characters and loses nothing", (max) => {
    const text = "आपका बिजली का बिल 1,250 रुपये है। कृपया 15 जनवरी तक भरें। ".repeat(150);
    const parts = splitText(text, max);
    expect(parts.length).toBeGreaterThan(1);
    expect(parts.every((p) => p.length > 0 && p.length <= max)).toBe(true);
    expect(squash(parts.join(""))).toBe(squash(text));
  });
});
