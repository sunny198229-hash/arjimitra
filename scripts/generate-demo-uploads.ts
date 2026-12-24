/**
 * Makes the blank forms and notices in demo-uploads/, for trying the upload with a real file.
 * Every office, name, number and address is invented. No form asks for an ID, bank or card number.
 *
 *   node scripts/generate-demo-uploads.ts
 */
import { copyFileSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import puppeteer, { type Browser } from "puppeteer-core";
import { SAMPLE_NOTICES } from "../src/lib/samples.ts";

type Row = string | { label: string; options: string[] };
type Form = { office: string; place: string; title: string; formNo: string; sections: [heading: string, rows: Row[]][]; attach: string[]; notes: string[] };

const GENDER: Row = { label: "Gender", options: ["Male", "Female", "Other"] };
const REFERENCE = "Sample Reference ID (Demo Only)";

const FORMS: Record<string, Form> = {
  "01_bank_savings_account_form": {
    office: "Sundarpur Gramin Sahakari Bank",
    place: "Gandhi Chowk Branch, Sundarpur",
    title: "Savings Account Opening Form",
    formNo: "SGSB / SA-01",
    sections: [
      ["Applicant", ["Full Name", "Father's or Mother's Name", "Date of Birth (DD/MM/YYYY)", GENDER, "Occupation"]],
      ["Contact", ["Mobile Number", "Email (optional)", "Current Address", "City and State", "PIN Code"]],
      ["Account", [{ label: "Type of Account", options: ["Basic Savings", "Regular Savings"] }, "Nominee Name (optional)", REFERENCE]],
    ],
    attach: ["One recent photograph", "Copy of one proof of identity", "Copy of one proof of address"],
    notes: ["No minimum balance is needed for a Basic Savings account.", "Submit the signed form at the branch, Monday to Friday, 10:00 AM to 4:00 PM."],
  },
  "02_electricity_new_connection_form": {
    office: "Sundarpur State Electricity Board",
    place: "Domestic Supply Section, Sundarpur Division",
    title: "Application for New Domestic Connection",
    formNo: "SSEB / NC-02",
    sections: [
      ["Applicant", ["Name of Applicant", "Father's or Husband's Name", "Mobile Number", "Email (optional)"]],
      ["Place of supply", ["Address for Connection", "Nearest Landmark", "PIN Code", { label: "Applicant is", options: ["Owner", "Tenant"] }]],
      ["Supply", [{ label: "Type of Supply", options: ["Single Phase", "Three Phase"] }, "Load Needed (kW)", REFERENCE]],
    ],
    attach: ["Copy of one proof of identity", "Copy of the property tax receipt or rent agreement", "Consent letter from the owner, if you are a tenant"],
    notes: ["An engineer will visit within 7 working days.", "Pay fees only at the office counter and take a printed receipt."],
  },
  "03_post_matric_scholarship_form": {
    office: "Sundarpur District Student Welfare Office",
    place: "Collectorate Road, Sundarpur",
    title: "Post-Matric Scholarship Application",
    formNo: "SWO / PMS-03",
    sections: [
      ["Student", ["Student's Full Name", "Date of Birth (DD/MM/YYYY)", GENDER, "Father's or Mother's Name", "Mobile Number"]],
      ["Study", ["College or Institute Name", "Course and Year", "Roll or Enrolment Number", "Marks in Last Examination (percent)"]],
      ["Family", [{ label: "Family's Yearly Income", options: ["Below Rs. 1 lakh", "Rs. 1 lakh to 2.5 lakh", "Above Rs. 2.5 lakh"] }, "Home Address", "PIN Code", REFERENCE]],
    ],
    attach: ["Copy of the last mark sheet", "Copy of the college admission receipt", "Income certificate of the family"],
    notes: ["Last date to submit: 31 January 2027.", "There is no fee for this application."],
  },
  "04_rti_application_form": {
    office: "Office of the Public Information Officer",
    place: "Sundarpur Municipal Corporation",
    title: "Application for Information under the Right to Information Act, 2005",
    formNo: "PIO / RTI-04",
    sections: [
      ["Applicant", ["Full Name of Applicant", "Address for Reply", "PIN Code", "Mobile Number", "Email (optional)"]],
      ["Information wanted", ["Department or Office Concerned", "Subject of the Information", "Period of the Information", "Details of the Information Wanted"]],
      ["Reply", [{ label: "Send the Reply by", options: ["Post", "Email", "In person"] }, { label: "Below Poverty Line", options: ["Yes", "No"] }, REFERENCE]],
    ],
    attach: ["Proof of payment of the application fee", "Copy of the Below Poverty Line card, if you ticked Yes"],
    notes: ["You do not have to give a reason for asking.", "Applicants below the poverty line pay no fee."],
  },
  "05_domicile_income_certificate_form": {
    office: "Office of the Tehsildar, Sundarpur",
    place: "Revenue Department, District Pune",
    title: "Application for Domicile and Income Certificate",
    formNo: "TEH / DI-05",
    sections: [
      ["Applicant", ["Full Name of Applicant", "Father's or Husband's Name", "Date of Birth (DD/MM/YYYY)", GENDER, "Mobile Number"]],
      ["Residence", ["Current Address", "Village or Ward", "PIN Code", "Living at This Address Since (Year)"]],
      ["Certificate", [{ label: "Certificate Needed", options: ["Domicile", "Income", "Both"] }, "Family's Yearly Income (Rs.)", "Purpose of the Certificate", REFERENCE]],
    ],
    attach: ["One recent photograph", "Copy of one proof of address", "Copy of the ration card or electricity bill"],
    notes: ["The certificate is ready about 15 days after a complete application."],
  },
  "06_ration_card_modification_form": {
    office: "Food and Civil Supplies Office, Sundarpur",
    place: "Ration Card Section",
    title: "Ration Card Update Form",
    formNo: "FCS / RC-06",
    sections: [
      ["Head of family", ["Name of Head of Family", "Current Address", "PIN Code", "Mobile Number"]],
      ["Change needed", [{ label: "Type of Change", options: ["Add a member", "Remove a member", "Change address"] }, "Name of the Member", "Member's Date of Birth (DD/MM/YYYY)", "Relation to Head of Family", "Reason for the Change", REFERENCE]],
    ],
    attach: ["Copy of the present ration card", "Birth certificate or marriage certificate of the member"],
    notes: ["There is no charge for this change."],
  },
};

const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const MADE_UP = "Made-up sample for trying ArjiMitra. Not a real office.";

const STYLE = `*{box-sizing:border-box;margin:0}body{font:14px/1.35 "Times New Roman",Tinos,serif;color:#111;background:#fff}
.page{padding:44px 52px}.top{text-align:center;border-bottom:2.5px double #111;padding-bottom:10px}.top h1{font-size:22px}.top h2{font-size:17px;margin-top:8px;text-transform:uppercase;text-decoration:underline}
.meta{display:flex;justify-content:space-between;font-size:12px;margin-top:8px}.photo{float:right;width:96px;height:112px;border:1px solid #111;margin:12px 0 8px 18px;display:grid;place-items:center;text-align:center;font-size:11px}
h3{font-size:13px;background:#e9e9e9;border:1px solid #111;padding:3px 8px;margin-top:14px;text-transform:uppercase}
.row{display:flex;gap:8px;align-items:flex-end;margin-top:11px}.row i{flex:1;border-bottom:1px dotted #111;height:17px}.box{display:inline-block;width:12px;height:12px;border:1px solid #111;margin:0 5px 0 14px;vertical-align:-1px}
ul{padding-left:20px;margin-top:5px}.sign{display:flex;justify-content:space-between;margin-top:34px}.made{margin-top:16px;text-align:center;font-size:11px;color:#444}`;

function formHtml(form: Form): string {
  const row = (item: Row, number: number) =>
    typeof item === "string"
      ? `<div class="row"><span>${number}. ${escape(item)}:</span><i></i></div>`
      : `<div class="row"><span>${number}. ${escape(item.label)}:${item.options.map((option) => `<span class="box"></span>${escape(option)}`).join("")}</span></div>`;
  let number = 0;
  const photo = form.attach.some((paper) => paper.includes("photograph")) ? '<div class="photo">Paste<br>photograph<br>here</div>' : "";
  return `<div class="page"><div class="top"><h1>${escape(form.office)}</h1><p>${escape(form.place)}</p><h2>${escape(form.title)}</h2></div>
<div class="meta"><span>Form No: ${form.formNo}</span><span>Fill in capital letters</span></div>
${form.sections.map(([heading, rows], i) => `<h3>${escape(heading)}</h3>${i === 0 ? photo : ""}${rows.map((item) => row(item, ++number)).join("")}`).join("")}
<h3>Papers to attach</h3><ul>${form.attach.map((paper) => `<li>${escape(paper)}</li>`).join("")}</ul>
<h3>Notes</h3><ul>${form.notes.map((note) => `<li>${escape(note)}</li>`).join("")}</ul>
<div class="sign"><span>Date: ____________</span><span>Signature or thumb impression: ________________</span></div><p class="made">${MADE_UP}</p></div>`;
}

function noticeHtml(lines: readonly string[], heading: number): string {
  return `<div class="page" style="font-size:18px;line-height:1.5">${lines
    .map((line, i) => (i <= heading ? `<p style="text-align:center;font-weight:bold;font-size:${i === 0 ? 24 : 19}px">${escape(line)}</p>` : `<p style="margin-top:13px">${escape(line)}</p>`))
    .join("")}<p class="made" style="margin-top:44px">${MADE_UP}</p></div>`;
}

/** The page as a phone would see it: a little turned, in warm light, on a wooden table. */
const onTable = (page: string, turn: number) => `<style>${STYLE}
body{width:1000px;height:1380px;overflow:hidden;background:linear-gradient(115deg,#8a6242,#6f4c31 45%,#85603f);display:grid;place-items:center}
.sheet{width:850px;height:1240px;background:#fffdf6;transform:perspective(2600px) rotateX(2deg) rotate(${turn}deg);box-shadow:0 18px 40px #0008}
.light{position:fixed;inset:0;background:radial-gradient(circle at 28% 18%,#fff3d038,#0000 55%),linear-gradient(140deg,#0000 55%,#3a200c38);mix-blend-mode:multiply}</style>
<div class="sheet">${page}</div><div class="light"></div>`;

/** Phones write the camera, and often the place, into a photo. This made-up block lets a test see that the app removes it. */
function withPhoneData(jpeg: Uint8Array): Uint8Array {
  const text = Buffer.from("Made-up sample photo, place removed on upload\0", "latin1");
  const tiff = Buffer.alloc(8 + 2 + 12 + 4);
  tiff.write("II*\0", 0, "latin1");
  tiff.writeUInt32LE(8, 4);
  tiff.writeUInt16LE(1, 8);
  // One entry: ImageDescription, as text, stored after the directory.
  tiff.writeUInt16LE(0x010e, 10);
  tiff.writeUInt16LE(2, 12);
  tiff.writeUInt32LE(text.length, 14);
  tiff.writeUInt32LE(tiff.length, 18);
  const body = Buffer.concat([Buffer.from("Exif\0\0", "latin1"), tiff, text]);
  const head = Buffer.from([0xff, 0xe1, 0, 0]);
  head.writeUInt16BE(body.length + 2, 2);
  return Buffer.concat([jpeg.subarray(0, 2), head, body, jpeg.subarray(2)]);
}

async function draw(browser: Browser, html: string, kind: "pdf" | "jpg"): Promise<Uint8Array> {
  const page = await browser.newPage();
  await page.setViewport({ width: 1000, height: 1380, deviceScaleFactor: 1.6 });
  await page.setContent(`<!doctype html><html lang="en"><meta charset="utf-8">${kind === "pdf" ? `<style>${STYLE}</style>` : ""}${html}</html>`);
  const file = kind === "pdf" ? await page.pdf({ format: "A4", printBackground: true }) : withPhoneData(await page.screenshot({ type: "jpeg", quality: 62 }));
  await page.close();
  return file;
}

const browser = await puppeteer.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: "chrome" });
for (const folder of ["demo-uploads", "public/demo-uploads"]) mkdirSync(folder, { recursive: true });
const save = (name: string, data: Uint8Array) => {
  writeFileSync(`demo-uploads/${name}`, data);
  copyFileSync(`demo-uploads/${name}`, `public/demo-uploads/${name}`);
  console.log(name, `${Math.round(statSync(`demo-uploads/${name}`).size / 1024)} KB`);
};
try {
  for (const [name, form] of Object.entries(FORMS)) {
    const photo = name.startsWith("06");
    save(`${name}.${photo ? "jpg" : "pdf"}`, await draw(browser, photo ? onTable(formHtml(form), -1.6) : formHtml(form), photo ? "jpg" : "pdf"));
  }
  save("07_municipal_water_bill_notice.jpg", await draw(browser, onTable(noticeHtml(SAMPLE_NOTICES["water-bill"], 2), 1.3), "jpg"));
  save("08_fake_disconnection_scam_notice.jpg", await draw(browser, onTable(noticeHtml(SAMPLE_NOTICES["scam-electricity"], 1), -2), "jpg"));
} finally {
  await browser.close();
}
