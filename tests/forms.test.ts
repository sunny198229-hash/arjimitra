import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { checkFields, type ReadField } from "@/lib/form-fields";
import { formText, SAMPLE_FORM_IDS, sampleForm } from "@/lib/forms";
import { formHtml } from "@/lib/letter-pdf";

const messages = JSON.parse(readFileSync("src/i18n/messages/en-IN.json", "utf8")) as Record<string, string>;

describe("sample forms", () => {
  it.each(SAMPLE_FORM_IDS)("%s asks for nothing private and has text for every field", (id) => {
    const form = sampleForm(id);
    const asked = form.fields.map((f) => f.label).join("\n");
    expect(asked).not.toMatch(/aadhaar|account number|card number|otp|\bpin number/i);
    for (const field of form.fields) expect(messages[`field_${field.id}`]).toBeTruthy();
    expect(new Set(form.fields.map((f) => f.id)).size).toBe(form.fields.length);
    expect(form.lines.every((line) => line.length <= 200)).toBe(true);
  });

  it("have 10, 10 and 9 details", () => {
    expect(SAMPLE_FORM_IDS.map((id) => sampleForm(id).fields.length)).toEqual([10, 10, 9]);
  });

  it("show empty fields as blanks in the text file", () => {
    const text = formText(sampleForm("bank"), { name: "Ramesh Patil" });
    expect(text).toContain("Full Name: Ramesh Patil");
    expect(text).toContain("Mobile Number: ____");
  });
});

describe("a form from a photo", () => {
  const lines = ["Library Membership Form", "Name of Applicant: ______", "Date of Birth: ______", "Aadhaar No: ______", "Bank Account Number: ____", "Member type: Student / Teacher", "Signature of Applicant"];
  const read = (label: string, line: number, more: Partial<ReadField> = {}): ReadField => ({ label, line, kind: "text", optional: false, options: [], ...more });

  it("keeps printed fields and leaves private numbers to be written by hand", () => {
    const { fields, byHand } = checkFields(
      [
        read("Name of Applicant:", 2),
        read("Date of Birth", 3, { kind: "date" }),
        read("Aadhaar No", 4),
        read("Bank Account Number", 5),
        read("Member type", 6, { kind: "choice", options: ["Student", "Teacher"] }),
        read("Signature of Applicant", 7),
        read("Mother's Maiden Name", 3),
        read("Name of Applicant", 2),
      ],
      lines,
    );
    expect(fields.map((f) => f.label)).toEqual(["Name of Applicant", "Date of Birth", "Member type"]);
    expect(fields[1]!.past).toBe(true);
    expect(fields[2]!.options).toEqual([{ value: "Student" }, { value: "Teacher" }]);
    expect(byHand).toEqual(["Aadhaar No", "Bank Account Number"]);
  });
});

describe("formHtml", () => {
  it("escapes values and adds the person's own language", async () => {
    const html = await formHtml({ office: "O", title: "T", subtitle: "", rtl: true, rows: [{ label: "Name", own: "پورا نام", value: "<script>x</script>" }], attachments: [], byHand: [] });
    expect(html).not.toContain("<script>");
    expect(html).toContain('dir="rtl"');
    expect(html).toContain("arabic");
  });
});
