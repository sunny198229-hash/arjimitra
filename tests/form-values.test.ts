import { describe, expect, it } from "vitest";
import { cleanAnswer, formProgress, readConfirmation, type FormField } from "@/lib/form-values";

const today = new Date(2026, 11, 25);
const field = (kind: FormField["kind"], more: Partial<FormField> = {}): FormField => ({ id: "x", label: "X", kind, ...more });
const clean = (kind: FormField["kind"], text: string, more?: Partial<FormField>) => cleanAnswer(field(kind, more), text, today);

describe("dates", () => {
  it.each(["01/052006", "1-5-2006", "1 May 2006", "01.05.2006", "2006-05-01", "०१/०५/२००६", "1 मई 2006", "01052006"])("reads %s", (text) => {
    expect(clean("date", text)).toEqual({ value: "01/05/2006", masked: false });
  });

  it.each(["not a date", "31/02/2006", "32/01/2006", "1/13/2006", "1/5/06", "2006"])("refuses %s", (text) => {
    expect(clean("date", text)).toEqual({ problem: "date" });
  });

  it("refuses a date of birth in the future", () => {
    expect(clean("date", "01/05/2030", { past: true })).toEqual({ problem: "date" });
    expect(clean("date", "01/05/2030")).toEqual({ value: "01/05/2030", masked: false });
  });
});

describe("numbers", () => {
  it("wants six digits in a PIN code", () => {
    expect(clean("pin", "411038")).toEqual({ value: "411038", masked: false });
    expect(clean("pin", "411 038")).toEqual({ value: "411038", masked: false });
    for (const wrong of ["123", "4110388", "011038", "Pune"]) expect(clean("pin", wrong)).toEqual({ problem: "pin" });
  });

  it.each(["+91 98765 43210", "09876543210", "98765-43210", "९८७६५४३२१०"])("reads the mobile number %s", (text) => {
    expect(clean("mobile", text)).toEqual({ value: "9876543210", masked: false });
  });

  it("refuses other mobile numbers and amounts", () => {
    for (const wrong of ["12345", "1234567890", "98765432101"]) expect(clean("mobile", wrong)).toEqual({ problem: "mobile" });
    expect(clean("number", "3 kW")).toEqual({ value: "3", masked: false });
    expect(clean("number", "zero")).toEqual({ problem: "number" });
  });
});

describe("text and choices", () => {
  it("keeps Indian names and addresses as they are", () => {
    expect(clean("text", " Ramesh S.  Patil ")).toEqual({ value: "Ramesh S. Patil", masked: false });
    expect(clean("text", "12 MG Road, Pune")).toEqual({ value: "12 MG Road, Pune", masked: false });
    expect(clean("text", "   ")).toEqual({ problem: "empty" });
  });

  it("hides an Aadhaar number given by mistake", () => {
    expect(clean("text", "1234 5678 9012")).toEqual({ value: "XXXX XXXX 9012", masked: true });
  });

  it("matches a choice, without reading female as male", () => {
    const options = [{ value: "Male", also: ["पुरुष"] }, { value: "Female", also: ["महिला"] }];
    expect(clean("choice", "female", { options })).toEqual({ value: "Female", masked: false });
    expect(clean("choice", "मैं महिला हूँ", { options })).toEqual({ value: "Female", masked: false });
    expect(clean("choice", "blue", { options })).toEqual({ problem: "choice" });
  });

  it("checks an email address", () => {
    expect(clean("email", "Ramesh@Example.com")).toEqual({ value: "ramesh@example.com", masked: false });
    expect(clean("email", "ramesh")).toEqual({ problem: "email" });
  });
});

describe("readConfirmation", () => {
  it.each(["yes", "haan", "sahi hai", "barobar", "ho", "Correct!", "हाँ", "बरोबर आहे", "ہاں"])("takes %s as yes", (text) => expect(readConfirmation(text)).toBe("yes"));
  it.each(["no", "nahi", "galat", "change", "sahi nahi hai", "नहीं", "नाही"])("takes %s as no", (text) => expect(readConfirmation(text)).toBe("no"));
  it.each(["", "Ramesh Patil", "my name is Ramesh S Patil yes"])("takes %s as neither", (text) => expect(readConfirmation(text)).toBeNull());
});

describe("formProgress", () => {
  const fields = Array.from({ length: 10 }, (_, i) => field("text", { id: `f${i}`, optional: i === 9 }));
  const fill = (n: number) => Object.fromEntries(fields.slice(0, n).map((f) => [f.id, "x"]));
  const all = fields.map((f) => f.id);

  it("never calls a form complete while a required field is empty", () => {
    const { filled, total, pending, state } = formProgress(fields, fill(8), all);
    expect([filled, total, pending.map((f) => f.id), state]).toEqual([8, 10, ["f8"], "pending"]);
  });

  it("is complete when only an optional field was skipped", () => {
    expect(formProgress(fields, fill(9), all).state).toBe("complete");
    expect(formProgress(fields, fill(10), []).state).toBe("complete");
  });

  it("is still in progress before every field was seen", () => {
    expect(formProgress(fields, fill(6), all.slice(0, 6)).state).toBe("started");
  });
});

it("takes no thousand-letter answer whole, and no answer made of pictures", () => {
  expect(cleanAnswer(field("text"), "अ".repeat(1000))).toMatchObject({ value: "अ".repeat(200) });
  expect(cleanAnswer(field("text"), "🔥🔥🔥")).toEqual({ problem: "empty" });
  for (const wrong of ["12345", "0000000000"]) expect(cleanAnswer(field("mobile"), wrong)).toEqual({ problem: "mobile" });
});
