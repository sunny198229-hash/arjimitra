import { describe, expect, it, vi } from "vitest";
import { keepNumberOrder } from "../src/lib/split-text";
import {
  blanksIn,
  blankUnknownNumbers,
  fillName,
  nameFrom,
  officeLines,
  unknownOffice,
  withoutNotKnowing,
  digitsFromWords,
  hasUnknownNumber,
  LETTER_FACTS,
  letterParts,
  letterText,
  mapLetter,
  missingFacts,
  sameFacts,
  withoutInventedEnclosure,
  withoutInventedLaw,
  type Letter,
  type LetterFact, signWithNameInBody } from "@/lib/letter";
import { LANGUAGE_CODES } from "@/config/languages";
import { letterHtml } from "@/lib/letter-pdf";
import { dateIn } from "@/lib/sarvam/letter";

vi.mock("server-only", () => ({}));

const letter: Letter = {
  kind: "reply",
  date: "24 December 2026",
  to: ["The Assistant Engineer", "Sundarpur"],
  subject: "Bill already paid",
  greeting: "Dear Sir or Madam,",
  body: ["I paid the bill on [Date of payment].", "Please keep the supply on. My receipt number is [Receipt number]."],
  closing: "Yours faithfully,",
  sender: ["Meera Jadhav", "[Account number]"],
};

describe("digitsFromWords", () => {
  it("turns spoken numbers into digits", () => {
    expect(digitsFromWords("two thousand four hundred rupees")).toBe("2400 rupees");
    expect(digitsFromWords("one lakh twenty-five thousand")).toBe("125000");
    expect(digitsFromWords("on the fifteenth of December")).toBe("on the 15 of December");
    expect(digitsFromWords("two hundred and sixty")).toBe("260");
    expect(digitsFromWords("nine eight seven zero")).toBe("9870");
  });
  it("leaves small numbers alone when asked", () => {
    expect(digitsFromWords("two days and fifteen hours", 11)).toBe("two days and 15 hours");
    expect(digitsFromWords("Someone often attends")).toBe("Someone often attends");
  });
});

describe("numbers nobody gave", () => {
  const known = "Total Payable | Rs. 2,400.00\npaid on 15 December\n24 December 2026";
  it("finds them and shows a blank instead", () => {
    expect(hasUnknownNumber("I paid Rs. 2400 on 15 December 2026.", known)).toBe(false);
    expect(hasUnknownNumber("Receipt 88123", known)).toBe(true);
    expect(blankUnknownNumbers("I paid Rs. 2,400.00 on 16 December, receipt 88123.", known)).toBe("I paid Rs. 2,400.00 on [date], receipt [number].");
  });
  it("checks a date as a whole", () => {
    const paper = "Date: 18 December 2026\nBilling Month | October 2026\npay before 4 January 2027\n24 December 2026";
    expect(blankUnknownNumbers("Notice dated 18 December 2024", paper)).toBe("Notice dated [date]");
    expect(blankUnknownNumbers("the bill for October 2027", paper)).toBe("the bill for [date]");
    expect(blankUnknownNumbers("on 4 December 2026", paper)).toBe("on [date]");
    expect(hasUnknownNumber("Notice dated 18 December 2026, bill for October 2026, by January 4, 2027", paper)).toBe(false);
    expect(hasUnknownNumber("dated 20 December 2026", "20/12/26")).toBe(false);
    expect(hasUnknownNumber("I may 2 times", "2")).toBe(false);
  });
  it("notices a reference number with a part missing", () => {
    const paper = "Notice No SESC/DN/4471, class 8 B";
    expect(blankUnknownNumbers("Notice No SESC/4471", paper)).toBe("Notice No [number]");
    expect(hasUnknownNumber("Notice No SESC/DN/4471, class 8-B", paper)).toBe(false);
  });
  it("keeps the numbers of a list", () => {
    expect(blankUnknownNumbers("3. Copy of the 2019 order", known)).toBe("3. Copy of the [number] order");
  });
});

describe("withoutInventedLaw", () => {
  it("drops laws nobody named", () => {
    expect(withoutInventedLaw("Please restore supply. This breaks Section 56 of the Electricity Act.", "", "complaint")).toBe("Please restore supply.");
    expect(withoutInventedLaw("Under Section 56 I ask for time.", "Notice under Section 56", "reply")).toContain("Section 56");
  });
  it("lets an RTI application name only its own Act", () => {
    expect(withoutInventedLaw("I ask under the Right to Information Act, 2005. Section 6 applies.", "", "rti")).toBe("I ask under the Right to Information Act, 2005.");
  });
});

describe("keepNumberOrder", () => {
  it("keeps the groups of a number together in right-to-left text", () => {
    const urdu = "رسید نمبر 88 4512 ہے، 15 دسمبر 2026";
    expect(keepNumberOrder(urdu)).toBe("رسید نمبر \u206688 4512\u2069 ہے، 15 دسمبر 2026");
    expect(keepNumberOrder(keepNumberOrder(urdu))).toBe(keepNumberOrder(urdu));
    expect(sameFacts(keepNumberOrder(urdu), "Receipt 88 4512, 15 December 2026")).toBe(true);
  });
});

describe("what the person does not know", () => {
  it("is never written in the letter", () => {
    expect(withoutNotKnowing("I have paid the bill, but I do not know the date of payment. Please check.")).toBe("I have paid the bill. Please check.");
    expect(withoutNotKnowing("I do not have the receipt number. Please check.")).toBe("Please check.");
    expect(withoutNotKnowing("The [Receipt number] is not available with me at this time.")).toBe("");
    expect(withoutNotKnowing("I do not have water at home.")).toBe("I do not have water at home.");
  });
});

describe("officeLines", () => {
  it("never addresses the letter to its own sender", () => {
    expect(officeLines(["Smt. Meera Jadhav", "Sub-Division Office"], ["Smt. Meera Jadhav"])).toEqual(["Sub-Division Office"]);
    expect(officeLines(["To, Smt. Meera Jadhav, House 12"], ["Meera Jadhav"])).toEqual(["[Name of the office]"]);
  });
  it("shows a blank instead of a nameless office", () => {
    expect(officeLines(["The Branch Manager", "the bank", "the branch"], [])).toEqual(["The Branch Manager"]);
    expect(officeLines(["the bank"], [])).toEqual(["[Name of the office]"]);
    expect(unknownOffice("complaint")).toEqual(["[Name of the office]"]);
    expect(unknownOffice("rti")).toEqual(["The Public Information Officer", "[Name of the office]"]);
  });
});

describe("names", () => {
  it("puts a given name into its blank", () => {
    expect(nameFrom("My name is Meera Jadhav.")).toBe("Meera Jadhav");
    expect(nameFrom("why do you want to know my name please")).toBe("");
    expect(fillName("[Your name]", "Kavin")).toBe("Kavin");
    expect(fillName("[Name of the office]", "Kavin")).toBe("[Name of the office]");
  });
});

describe("missingFacts", () => {
  const nothing = Object.fromEntries(Object.keys(LETTER_FACTS).map((fact) => [fact, ""])) as Record<LetterFact, string>;
  it("asks for the payment first, and only for what is missing", () => {
    expect(missingFacts("reply", true, { ...nothing, office: "Sundarpur", name: "Meera" })).toEqual(["payment_date", "receipt_number"]);
    expect(missingFacts("leave", false, { ...nothing, reason: "fever" })).toEqual(["leave_days", "class_or_job", "name"]);
  });
  it("never asks more than five questions", () => {
    expect(missingFacts("complaint", true, nothing)).toHaveLength(5);
  });
});

describe("withoutInventedEnclosure", () => {
  it("drops it only when the person did not speak of a copy", () => {
    expect(withoutInventedEnclosure("I have paid. I am enclosing the receipt.", "I have paid")).toBe("I have paid.");
    expect(withoutInventedEnclosure("I am enclosing the receipt.", "I will send a copy")).toBe("I am enclosing the receipt.");
  });
});

describe("letters", () => {
  it("lists each blank once", () => {
    expect(blanksIn(letter)).toEqual(["[Date of payment]", "[Receipt number]", "[Account number]"]);
  });
  it("changes every part and keeps the shape", () => {
    const changed = mapLetter(letter, (text, i) => `${i}:${text}`);
    expect(letterParts(changed)).toEqual(letterParts(letter).map((text, i) => `${i}:${text}`));
    expect(letterText(letter)).toContain("Yours faithfully,\nMeera Jadhav\n[Account number]");
  });
  it("rejects a translation that loses a number or a blank", () => {
    expect(sameFacts("मैंने [भुगतान की तारीख] को ₹2,400 दिए", "I paid Rs. 2400 on [Date]")).toBe(true);
    expect(sameFacts("मैंने ₹2,400 दिए", "I paid Rs. 2400 on [Date]")).toBe(false);
    expect(sameFacts("मैंने [तारीख] को दिए", "I paid Rs. 2400 on [Date]")).toBe(false);
  });
});

describe("letterHtml", () => {
  it("escapes the text and blocks scripts and network access", async () => {
    const html = await letterHtml({ ...letter, subject: '<img src=x onerror="alert(1)">' }, "en-IN");
    expect(html).not.toContain("<img");
    expect(html).toContain("default-src 'none'");
    expect(html).toContain('<span class="blank">[Receipt number]</span>');
  });
  it("adds only the fonts the letter uses, and sets Urdu right to left", async () => {
    const html = await letterHtml({ ...letter, subject: "بل ادا ہو چکا ہے" }, "ur-IN");
    expect(html).toContain('dir="rtl"');
    expect(html).toContain('font-family:"arabic"');
    expect(html).not.toContain('font-family:"tamil"');
  });
});

describe("signWithNameInBody", () => {
  it.each([
    [["[Your name]", "Pune"], "My name is Sunita Devi and I am writing about a bill.", ["Sunita Devi", "Pune"]],
    [["[Your name]"], "My name is Ramesh K. Patil. My bill is wrong.", ["Ramesh K. Patil"]],
    [["[Your name]"], "My bill is wrong.", ["[Your name]"]],
    [["[Your name]"], "My name is [Your name].", ["[Your name]"]],
    [["R. Patil"], "My name is Ramesh Patil.", ["R. Patil"]],
  ])("%j + %s", (sender, body, signed) => {
    expect(signWithNameInBody(sender, [body])).toEqual(signed);
  });
});

describe("the date of a letter", () => {
  it.each([
    ["en-IN", "25 December 2026"],
    ["hi-IN", "25 दिसंबर 2026"],
    ["mr-IN", "25 डिसेंबर 2026"],
    ["bn-IN", "25 ডিসেম্বর 2026"],
    ["ur-IN", "25 دسمبر 2026"],
  ] as const)("is written the way %s writes it", (language, text) => expect(dateIn("25 December 2026", language)).toBe(text));
  it("is written in every language, and never lost", () => {
    for (const code of LANGUAGE_CODES) expect(dateIn("1 January 2027", code)).toMatch(/^1 .+ 2027$/);
    expect(dateIn("[date]", "hi-IN")).toBe("[date]");
  });
});
