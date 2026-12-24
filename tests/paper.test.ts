import { describe, expect, it } from "vitest";
import { maskAadhaar } from "@/lib/aadhaar";
import { agreeOn, findSource, hidesNumber, withoutLineMentions, MAX_LINE_CHARS, numbersIn, numbersSupported, pagesToLines, scamSigns, withoutNumbers } from "@/lib/paper";
import { checkPhoto } from "@/lib/photo-quality";

// Made-up numbers. 234567890124 passes the Aadhaar check digit; 234567890125 does not.
describe("maskAadhaar", () => {
  it.each([
    ["Aadhaar: 2345 6789 0124", "Aadhaar: XXXX XXXX 0124"],
    ["2345-6789-0124.", "XXXX-XXXX-0124."],
    ["number 234567890124 given", "number XXXXXXXX0124 given"],
    ["आधार २३४५ ६७८९ ०१२४", "आधार XXXX XXXX ०१२४"],
    ["आधार नंबर 234567890125", "आधार नंबर XXXXXXXX0125"],
  ])("masks %s", (text, expected) => expect(maskAadhaar(text)).toBe(expected));

  it.each([
    "Consumer Number | 170045528816",
    "Consumer No 234567890124",
    "Ref 234567890125",
    "Phone 90000 00000",
    "Card 1111 2222 3333 4444",
    "Rs. 2,400.00 by 4 January 2027",
  ])("leaves %s alone", (text) => expect(maskAadhaar(text)).toBe(text));
});

describe("pagesToLines", () => {
  it("keeps reading order, table rows and exact words", () => {
    const lines = pagesToLines([
      { page_num: 2, blocks: [{ text: "Last page", reading_order: 1 }] },
      {
        page_num: 1,
        blocks: [
          { text: "<table>\n<tr>\n<td>Amount &amp; fee</td>\n<td>Rs. 2,400.00</td>\n</tr>\n<tr><td>Month</td><td>October</td></tr></table>", layout_tag: "table", reading_order: 2 },
          { text: "NOTICE\nNo: 44", layout_tag: "headline", reading_order: 1 },
        ],
      },
    ]);
    expect(lines).toEqual(["NOTICE", "No: 44", "Amount & fee | Rs. 2,400.00", "Month | October", "Last page"]);
  });

  it("leaves out descriptions of pictures, masks Aadhaar and splits long text", () => {
    const lines = pagesToLines([
      { blocks: [{ text: "A round blue stamp", layout_tag: "image" }, { text: "2345 6789 0124" }, { text: "Pay the bill now. ".repeat(40) }] },
    ]);
    expect(lines[0]).toBe("XXXX XXXX 0124");
    expect(lines.length).toBeGreaterThan(3);
    expect(lines.every((l) => l.length <= MAX_LINE_CHARS)).toBe(true);
  });
});

describe("source lines", () => {
  const lines = ["Date: 18/12/2026", "Total Payable | Rs. 2,400.00", "Pay on or before 4 January 2027.", "देय राशि ₹२,४००"];

  it("finds the quoted words even when the line number is wrong", () => {
    expect(findSource("4 January 2027", 3, lines)).toBe(lines[2]);
    expect(findSource("rs 2,400.00", 1, lines)).toBe(lines[1]);
    expect(findSource("₹2,400", 4, lines)).toBe(lines[3]);
  });

  it("refuses words that are not in the paper", () => {
    expect(findSource("5 January 2027", 3, lines)).toBeNull();
    expect(findSource("", 1, lines)).toBeNull();
    expect(findSource("...", 1, lines)).toBeNull();
  });

  it("shows every line of a quote that runs over several lines", () => {
    const wrapped = ["Sundarpur Power Company", "Nadi Road", "If you have paid, submit a copy at", "This office."];
    expect(findSource("SUNDARPUR POWER COMPANY\nNadi Road", 1, wrapped)).toBe("Sundarpur Power Company Nadi Road");
    expect(findSource("submit a copy at this office", 4, wrapped)).toBe("If you have paid, submit a copy at This office.");
  });

  it("joins sentences that the page wraps over two lines", () => {
    const text = "Office Road\nPlease submit a copy of the receipt at\nthis office. Thank you.\nAmount:\nfive";
    expect(pagesToLines([{ blocks: [{ text }] }])).toEqual(["Office Road", "Please submit a copy of the receipt at this office.", "Thank you.", "Amount:", "five"]);
  });

  it("does not trust numbers spelled out in words", () => {
    expect(hidesNumber("Pay two thousand four hundred rupees", lines[1])).toBe(true);
    expect(hidesNumber("Reply within fifteen days", "within fifteen days")).toBe(false);
    expect(withoutNumbers("Visit the office. Pay two thousand rupees.")).toBe("Visit the office.");
  });

  it("compares numbers across scripts and styles", () => {
    expect(numbersIn("₹२,४००.०० by 04/01")).toEqual(["2400", "4", "1"]);
    expect(numbersSupported("४ जनवरी २०२७", lines[2]!)).toBe(true);
    expect(numbersSupported("4 जनवरी 2027", "Last date 04/01/27")).toBe(true);
    expect(numbersSupported("₹2,500", lines[1]!)).toBe(false);
    expect(numbersSupported("सात दिन", "seven days")).toBe(true);
  });

  it("drops sentences with numbers from text that has no source line", () => {
    expect(withoutNumbers("यह बिजली का नोटिस है। 4 जनवरी तक भरें। कार्यालय जाएँ।")).toBe("यह बिजली का नोटिस है। कार्यालय जाएँ।");
    expect(withoutNumbers("Pay 500.")).toBe("");
  });
});

describe("withoutLineMentions", () => {
  it("removes our line numbers but keeps the answer", () => {
    expect(withoutLineMentions("The late fee is Rs. 60.00. You can see this on line 13.")).toBe("The late fee is Rs. 60.00.");
    expect(withoutLineMentions("The late fee is Rs. 60.00 (line 13).")).toBe("The late fee is Rs. 60.00.");
    expect(withoutLineMentions("Pay Rs. 2,400.00 by 4 January 2027.")).toBe("Pay Rs. 2,400.00 by 4 January 2027.");
  });
});

describe("agreeOn", () => {
  const fact = (text: string) => ({ text, source: `line with ${text}` });
  it("takes the most common answer and never drops a fact that one reading found", () => {
    expect(agreeOn([fact("4 January 2027"), fact("18 December 2026"), fact("04 January 2027")])?.text).toBe("4 January 2027");
    expect(agreeOn([null, null, fact("4 January 2027")])?.text).toBe("4 January 2027");
    expect(agreeOn([null, null, null])).toBeNull();
  });
});

describe("scam signs", () => {
  it("keeps signs that are really in the paper", () => {
    const lines = ["Tell us the OTP on your phone", "You will be arrested today"];
    expect(scamSigns([{ kind: "arrest", quote: "arrested today", line: 2 }, { kind: "otp", quote: "Tell us the OTP", line: 1 }], lines)).toEqual([
      { kind: "arrest", source: lines[1] },
      { kind: "otp", source: lines[0] },
    ]);
    expect(scamSigns([{ kind: "arrest", quote: "police will come", line: 1 }], ["Your bill is ready."])).toEqual([]);
  });

  it("does not treat a safety warning as a scam", () => {
    const line = "Never share your OTP with anyone.";
    expect(scamSigns([{ kind: "otp", quote: "share your OTP", line: 1 }], [line])).toEqual([]);
  });

  it("finds a personal UPI ID by itself, but not an email address", () => {
    expect(scamSigns([], ["राशि suresh.k92@okaxis पर भेजें"])).toEqual([{ kind: "upi", source: "राशि suresh.k92@okaxis पर भेजें" }]);
    expect(scamSigns([], ["Write to help@paytm.example or office@sundarpur.example"])).toEqual([]);
  });
});

describe("checkPhoto", () => {
  const size = 200;
  const page = (paper: number, ink: number, margin: number) => {
    const gray = new Uint8Array(size * size).fill(paper);
    for (let y = margin; y < size - margin; y++) for (let x = margin; x < size - margin; x++) if (y % 12 < 5 && x % 6 < 2) gray[y * size + x] = ink;
    return gray;
  };
  const blur = (gray: Uint8Array, times: number) => {
    let now = gray;
    for (let t = 0; t < times; t++) now = now.map((v, i) => Math.round((v + (now[i - 1] ?? v) + (now[i + 1] ?? v) + (now[i - size] ?? v) + (now[i + size] ?? v)) / 5));
    return now;
  };

  it("accepts a clear page", () => expect(checkPhoto(page(240, 20, 20), size, size, 2000)).toBeNull());
  it("warns about a small, dark or cut-off photo", () => {
    expect(checkPhoto(page(240, 20, 20), size, size, 500)).toBe("small");
    expect(checkPhoto(page(50, 5, 20), size, size, 2000)).toBe("dark");
    expect(checkPhoto(page(240, 20, 0), size, size, 2000)).toBe("cut_off");
  });
  it("warns about a blurred photo", () => {
    const wide = new Uint8Array(size * size).fill(240);
    for (let y = 30; y < 170; y++) for (let x = 30; x < 170; x++) if (x % 40 < 20) wide[y * size + x] = 20;
    expect(checkPhoto(blur(wide, 12), size, size, 2000)).toBe("blurry");
  });
});
