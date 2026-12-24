import { describe, expect, it } from "vitest";
import { maskAadhaar } from "@/lib/aadhaar";
import { MAX_LINE_CHARS, scamSigns } from "@/lib/paper";
import { isSampleNotice, SAMPLE_NOTICE_IDS, SAMPLE_NOTICES } from "@/lib/samples";

describe("sample notices", () => {
  it.each(SAMPLE_NOTICE_IDS)("%s fits the limits and has no identity number", (id) => {
    const lines: readonly string[] = SAMPLE_NOTICES[id];
    expect(lines.every((line) => line.length <= MAX_LINE_CHARS && maskAadhaar(line) === line)).toBe(true);
    expect(lines.join("\n")).not.toMatch(/\d{9,}/);
  });

  it("finds the personal UPI ID in the scam only", () => {
    expect(scamSigns([], [...SAMPLE_NOTICES["scam-electricity"]])).toEqual([
      { kind: "upi", source: expect.stringContaining("discom.urgent99@okaxis") },
      { kind: "otp", source: expect.stringContaining("6-digit verification OTP") },
      { kind: "cutoff", source: expect.stringContaining("disconnected in 2 hours") },
    ]);
    expect(scamSigns([], [...SAMPLE_NOTICES["water-bill"]])).toEqual([]);
  });

  it("does not take the bank's OTP advice for a scam", () => {
    const lines = [...SAMPLE_NOTICES["bank-kyc"]];
    const quote = "The bank never asks for your OTP, PIN or password.";
    expect(scamSigns([{ kind: "otp", quote, line: lines.findIndex((line) => line.includes(quote)) + 1 }], lines)).toEqual([]);
  });

  it("knows its own names only", () => {
    expect(isSampleNotice("water-bill")).toBe(true);
    expect(isSampleNotice("toString")).toBe(false);
  });
});
