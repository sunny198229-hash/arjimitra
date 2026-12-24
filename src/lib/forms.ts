import type { FormField } from "./form-values";

export type FormDefinition = {
  /** Official title, in the words of the form */
  title: string;
  office: string;
  fields: FormField[];
  /** Papers to attach, in the words of the form */
  attachments: string[];
  /** Private numbers the form wants. The app never asks for them. */
  byHand: string[];
  /** Everything the form says, for answering questions about it */
  lines: string[];
};

const FULL_NAME: FormField = { id: "name", label: "Full Name", kind: "text" };
const BIRTH: FormField = { id: "dob", label: "Date of Birth", kind: "date", past: true };
const MOBILE: FormField = { id: "mobile", label: "Mobile Number", kind: "mobile" };
const PIN: FormField = { id: "pin", label: "PIN Code", kind: "pin" };

type Sample = Omit<FormDefinition, "lines" | "byHand"> & { notes: string[] };

const SAMPLES = {
  bank: {
    title: "Savings Account Opening Form",
    office: "Sundarpur Gramin Sahakari Bank",
    fields: [
      FULL_NAME,
      { id: "parent", label: "Father's or Mother's Name", kind: "text" },
      BIRTH,
      { id: "gender", label: "Gender", kind: "choice", options: [{ value: "Male" }, { value: "Female" }, { value: "Other" }] },
      MOBILE,
      { id: "email", label: "Email", kind: "email", optional: true },
      { id: "address", label: "Current Address", kind: "text" },
      { id: "city", label: "City and State", kind: "text" },
      PIN,
      { id: "reference", label: "Sample Reference ID (Demo Only)", kind: "text" },
    ],
    attachments: ["One recent photograph", "Copy of one proof of identity", "Copy of one proof of address"],
    notes: [
      "This is a basic savings account. No minimum balance is needed.",
      "Email is optional.",
      "A PAN card is not needed to open this account. It can be given later at the branch.",
      "Submit the signed form at the branch between 10:00 AM and 4:00 PM, Monday to Friday.",
    ],
  },
  scholarship: {
    title: "Post-Matric Scholarship Application",
    office: "Sundarpur District Student Welfare Office",
    fields: [
      { ...FULL_NAME, label: "Student's Full Name" },
      BIRTH,
      { id: "college", label: "College or Institute Name", kind: "text" },
      { id: "course", label: "Course and Year", kind: "text" },
      { id: "roll", label: "Roll or Enrolment Number", kind: "text" },
      {
        id: "income",
        label: "Family's Yearly Income",
        kind: "choice",
        options: [{ value: "Below Rs. 1 lakh" }, { value: "Rs. 1 lakh to 2.5 lakh" }, { value: "Rs. 2.5 lakh to 8 lakh" }, { value: "Above Rs. 8 lakh" }],
      },
      { id: "address", label: "Home Address", kind: "text" },
      PIN,
      MOBILE,
      { id: "branch", label: "Student's Bank Branch Name (Demo Only)", kind: "text" },
    ],
    attachments: ["Copy of the last mark sheet", "Copy of the college admission receipt", "Income certificate of the family"],
    notes: [
      "The student must have passed Class 10 and be studying in a college or institute.",
      "The income certificate must be from the current financial year.",
      "Submit the signed form at the college office on or before 31 January 2027.",
    ],
  },
  electricity: {
    title: "New Domestic Electricity Connection",
    office: "Sundarpur Electricity Supply Company",
    fields: [
      { ...FULL_NAME, label: "Applicant's Full Name" },
      { id: "spouse", label: "Father's or Spouse's Name", kind: "text" },
      { id: "address", label: "Property Address", kind: "text" },
      { id: "landmark", label: "Landmark", kind: "text" },
      PIN,
      MOBILE,
      { id: "phase", label: "Connection Type", kind: "choice", options: [{ value: "Single Phase", also: ["single", "one"] }, { value: "Three Phase", also: ["three"] }] },
      { id: "load", label: "Load Needed (kW)", kind: "number" },
      { id: "ownership", label: "Ownership", kind: "choice", options: [{ value: "Owner" }, { value: "Tenant" }] },
    ],
    attachments: ["Copy of one proof of identity", "Copy of the property tax receipt or rent agreement", "Consent letter from the owner, if you are a tenant"],
    notes: [
      "A single phase connection is enough for most homes with a load of up to 5 kW.",
      "The company checks the property within 7 working days after the form is submitted.",
      "Submit the signed form at the sub-division office. Pay any fee only at the office counter.",
    ],
  },
} satisfies Record<string, Sample>;

export type SampleForm = keyof typeof SAMPLES;
export const SAMPLE_FORM_IDS = Object.keys(SAMPLES) as [SampleForm, ...SampleForm[]];

export function isSampleForm(value: unknown): value is SampleForm {
  return typeof value === "string" && Object.hasOwn(SAMPLES, value);
}

export function sampleForm(id: SampleForm): FormDefinition {
  const { title, office, fields, attachments, notes }: Sample = SAMPLES[id];
  return {
    title,
    office,
    fields,
    attachments,
    byHand: [],
    lines: [
      office,
      title,
      ...fields.map((field) => `${field.label}${field.optional ? " (optional)" : ""}${field.options ? `: ${field.options.map((o) => o.value).join(" / ")}` : ""}`),
      ...attachments.map((paper) => `Attach: ${paper}`),
      ...notes,
    ],
  };
}

/** A filled form as plain text, for downloading and sharing. Empty fields stay visible as blanks. */
export function formText(form: FormDefinition, values: Record<string, string>): string {
  return [
    form.office,
    form.title,
    "",
    ...form.fields.map((field) => `${field.label}: ${values[field.id] || "____________"}`),
    ...form.byHand.map((label) => `${label}: ____________ (write by hand)`),
    ...(form.attachments.length ? ["", "Attach:", ...form.attachments.map((paper) => `[ ] ${paper}`)] : []),
    "",
    "Date: ____________    Signature or thumb impression: ____________",
    "",
    "Filled with the help of ArjiMitra. Check every detail before you submit it.",
  ].join("\n");
}
