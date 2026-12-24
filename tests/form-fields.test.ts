import { expect, it } from "vitest";
import { checkFields, type ReadField } from "@/lib/form-fields";

const DOTS = "...................................................";

/** What Document AI really read from demo-uploads/06_ration_card_modification_form.jpg. */
const LINES = [
  "Food and Civil Supplies Office, Sundarpur", "Ration Card Section", "RATION CARD UPDATE FORM", "Form No: FCS / RC-06 | Fill in capital letters", "HEAD OF FAMILY",
  "1.", `Name of Head of Family: | ${DOTS}`, "2.", `Current Address: | ${DOTS}`, "3.", `PIN Code: | ${DOTS}`, "4.", `Mobile Number: | ${DOTS}`, "CHANGE NEEDED",
  "5.", "Type of Change: ☐ Add a member ☐ Remove a member ☐ Change address |", "6.", `Name of the Member: | ${DOTS}`, "7.", `Member's Date of Birth (DD/MM/YYYY): | ${DOTS}`,
  "8.", `Relation to Head of Family: | ${DOTS}`, "9.", `Reason for the Change: | ${DOTS}`, "10.", `Sample Reference ID (Demo Only): | ${DOTS}`, "PAPERS TO ATTACH", "Date: _________", "Signature or thumb impression: ___________",
];
const plain = (label: string): ReadField => ({ label, line: LINES.findIndex((line) => line.startsWith(label)) + 1, kind: "text", optional: false, options: [] });

it("finds the right check for each detail, even when the model calls everything text", () => {
  // The two headings and all the kinds "text" are what the live model answered.
  const read = ["Form No: FCS / RC-06 | Fill in capital letters", "HEAD OF FAMILY", "Name of Head of Family", "Current Address", "PIN Code", "Mobile Number", "Type of Change", "Name of the Member", "Member's Date of Birth (DD/MM/YYYY)", "Relation to Head of Family", "Reason for the Change", "Sample Reference ID (Demo Only)", "Date"];
  const { fields, byHand } = checkFields(read.map(plain), LINES);
  expect(fields.map((f) => [f.label, f.kind])).toEqual([
    ["Name of Head of Family", "text"],
    ["Current Address", "text"],
    ["PIN Code", "pin"],
    ["Mobile Number", "mobile"],
    ["Type of Change", "choice"],
    ["Name of the Member", "text"],
    ["Member's Date of Birth (DD/MM/YYYY)", "date"],
    ["Relation to Head of Family", "text"],
    ["Reason for the Change", "text"],
    ["Sample Reference ID (Demo Only)", "text"],
  ]);
  expect(fields[4]!.options).toEqual([{ value: "Add a member" }, { value: "Remove a member" }, { value: "Change address" }]);
  expect(fields[6]).toMatchObject({ past: true });
  expect(byHand).toEqual([]);
});

it("knows an optional detail by its words, and keeps capitals that have a blank to fill", () => {
  const lines = ["7. Email (optional): ____", "FULL NAME: ______", "ADDRESS", "Gender: [ ] Male [ ] Female"];
  const { fields } = checkFields([["7. Email (optional)", 1], ["FULL NAME", 2], ["Gender", 4]].map(([label, line]) => ({ label: String(label), line: Number(line), kind: "text", optional: false, options: [] })), lines);
  expect(fields).toMatchObject([{ label: "Email (optional)", kind: "email", optional: true }, { label: "FULL NAME", kind: "text" }, { kind: "choice", options: [{ value: "Male" }, { value: "Female" }] }]);
});

it("keeps what the model knew better", () => {
  const { fields } = checkFields([{ label: "Load Needed", line: 1, kind: "number", optional: true, options: [] }, { label: "Applicant is", line: 2, kind: "choice", optional: false, options: ["Owner", "Tenant"] }], ["Load Needed: ____", "Applicant is: Owner / Tenant"]);
  expect(fields).toMatchObject([{ kind: "number", optional: true }, { kind: "choice", options: [{ value: "Owner" }, { value: "Tenant" }] }]);
});
