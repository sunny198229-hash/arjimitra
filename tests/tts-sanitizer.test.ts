import { describe, expect, it } from "vitest";
import { sanitizeForTTS } from "@/lib/audio/tts-sanitizer";

describe("sanitizeForTTS", () => {
  it.each([
    ["en-IN", "Father's / Husband's name", "Father's or Husband's name"],
    ["hi-IN", "पति/पत्नी का नाम", "पति या पत्नी का नाम"],
    ["mr-IN", "पती/पत्नीचे नाव", "पती किंवा पत्नीचे नाव"],
    ["en-IN", "DOB: 01/05/2006", "date of birth: 01/05/2006"],
    ["en-IN", "Your PIN code", "Your pin code"],
    ["en-IN", "An RTI letter", "An R T I letter"],
    ["en-IN", "Pay ₹4,850 now", "Pay 4,850 rupees now"],
    ["en-IN", "Pay Rs. 380.50.", "Pay 380.50 rupees."],
    ["hi-IN", "₹4,850 भेजें", "4,850 रुपये भेजें"],
    ["en-IN", "**Bold** and *soft* [Date]", "Bold and soft Date"],
    ["en-IN", "Done ✅ see https://example.com/a?b=c now", "Done see now"],
  ] as const)("%s: %s", (language, text, spoken) => {
    expect(sanitizeForTTS(text, language)).toBe(spoken);
  });

  it("keeps line breaks, where the voice pauses", () => {
    expect(sanitizeForTTS("One\nTwo", "en-IN")).toBe("One\nTwo");
  });
});
