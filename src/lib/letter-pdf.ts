import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import puppeteer, { type Browser } from "puppeteer-core";
import { getLanguage, type LanguageCode } from "../config/languages";
import type { Letter } from "./letter";

// Only the fonts a letter uses are put in its PDF, so it stays small enough to share.
const FONTS: [file: string, script: RegExp][] = [
  ["latin", /^/],
  ["latin-ext", /[\u0100-\u024f\u20a0-\u20c0]/],
  ["devanagari", /\p{Script=Devanagari}/u],
  ["bengali", /\p{Script=Bengali}/u],
  ["telugu", /\p{Script=Telugu}/u],
  ["tamil", /\p{Script=Tamil}/u],
  ["gujarati", /\p{Script=Gujarati}/u],
  ["kannada", /\p{Script=Kannada}/u],
  ["malayalam", /\p{Script=Malayalam}/u],
  ["gurmukhi", /\p{Script=Gurmukhi}/u],
  ["oriya", /\p{Script=Oriya}/u],
  ["arabic", /\p{Script=Arabic}/u],
];

export async function letterPdf(letter: Letter, code: LanguageCode): Promise<Uint8Array> {
  return printPdf(await letterHtml(letter, code));
}

const STEP_MS = 12_000;

/** The browser that prints sometimes gets stuck while it starts. A second one nearly always works. */
async function printPdf(html: string): Promise<Uint8Array> {
  return printOnce(html).catch(() => printOnce(html));
}

async function printOnce(html: string): Promise<Uint8Array> {
  const browser = await launch();
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "load", timeout: STEP_MS });
    return await page.pdf({ format: "A4", printBackground: true, timeout: STEP_MS });
  } finally {
    await close(browser);
  }
}

/** Nobody should wait for a finished PDF because the browser is slow to close. */
async function close(browser: Browser): Promise<void> {
  const closed = await Promise.race([browser.close().then(() => true, () => false), new Promise<false>((resolve) => setTimeout(resolve, 2_000, false))]);
  if (!closed) browser.process()?.kill("SIGKILL");
}

async function launch(): Promise<Browser> {
  // On a computer, use the Chrome that is installed. On the server, use the one that comes with the app.
  const limits = { timeout: STEP_MS, protocolTimeout: STEP_MS };
  if (process.env.CHROME_PATH) return puppeteer.launch({ ...limits, executablePath: process.env.CHROME_PATH });
  if (process.platform !== "linux") return puppeteer.launch({ ...limits, channel: "chrome" });
  const { default: chromium } = await import("@sparticuz/chromium");
  return puppeteer.launch({ ...limits, args: chromium.args, executablePath: await chromium.executablePath(), headless: "shell" });
}

export async function letterHtml(letter: Letter, code: LanguageCode): Promise<string> {
  const { dir } = getLanguage(code);
  const { faces, family } = await fontsFor(JSON.stringify(letter));
  const lines = (texts: string[]) => texts.map(show).join("<br>");
  // The policy blocks scripts and all network access, whatever the text contains.
  return `<!doctype html><html lang="${code}" dir="${dir}"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; font-src data:">
<style>
${faces}
@page{margin:22mm 20mm}
body{margin:0;font:12pt/${dir === "rtl" ? 2.2 : 1.6} ${family},sans-serif;color:#000;overflow-wrap:anywhere}
p{margin:0 0 5mm;orphans:2;widows:2}
.date{text-align:end}.subject{font-weight:700}.end{margin-top:9mm;break-inside:avoid}.sign{margin-top:14mm}
.blank{border-bottom:1px solid #000;font-weight:700}
</style></head><body>
<p class="date">${show(letter.date)}</p>
<p>${lines(letter.to)}</p>
<p class="subject">${show(letter.subject)}</p>
<p>${show(letter.greeting)}</p>
${letter.body.map((paragraph) => `<p>${show(paragraph)}</p>`).join("\n")}
<div class="end"><p>${show(letter.closing)}</p><p class="sign">${lines(letter.sender)}</p></div>
</body></html>`;
}

/** Puts only the fonts this text needs into the page. */
async function fontsFor(all: string): Promise<{ faces: string; family: string }> {
  const used = FONTS.filter(([, script]) => script.test(all));
  const faces = await Promise.all(
    used.flatMap(([file]) =>
      [400, 700].map(async (weight) => {
        const data = await readFile(path.join(process.cwd(), "assets/fonts", `${file}-${weight}.woff2`), "base64");
        return `@font-face{font-family:"${file}";font-weight:${weight};src:url(data:font/woff2;base64,${data}) format("woff2")}`;
      }),
    ),
  );
  return { faces: faces.join("\n"), family: used.map(([file]) => `"${file}"`).join(",") };
}

export type PrintedForm = { office: string; title: string; subtitle: string; rtl: boolean; rows: { label: string; own: string; value: string }[]; attachments: string[]; byHand: string[] };

export async function formPdf(form: PrintedForm): Promise<Uint8Array> {
  return printPdf(await formHtml(form));
}

export async function formHtml({ office, title, subtitle, rtl, rows, attachments, byHand }: PrintedForm): Promise<string> {
  const { faces, family } = await fontsFor(JSON.stringify([office, title, subtitle, rows, attachments, byHand]));
  const own = (text: string) => (text ? `<small dir="${rtl ? "rtl" : "ltr"}">${show(text)}</small>` : "");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; font-src data:">
<style>
${faces}
@page{margin:16mm 16mm}
body{margin:0;font:11pt/1.5 ${family},sans-serif;color:#000;overflow-wrap:anywhere}
header{text-align:center;border-bottom:2px solid #1e2a69;padding-bottom:4mm}h1{margin:0;font-size:17pt;color:#1e2a69}small{display:block;font-size:9.5pt;color:#444}
table{width:100%;border-collapse:collapse;margin-top:6mm}td{border:1px solid #777;padding:2mm 3mm;vertical-align:top}td:first-child{width:42%}tr{break-inside:avoid}.v{font-weight:700;font-size:12pt}
ul{list-style:none;padding:0;margin:2mm 0}.sign{display:flex;justify-content:space-between;margin-top:18mm;break-inside:avoid}footer{margin-top:10mm;font-size:8.5pt;color:#444}
</style></head><body>
<header><h1>${show(title)}</h1>${own(subtitle)}<div>${show(office)}</div></header>
<table>${rows.map((row) => `<tr><td>${show(row.label)}${own(row.own)}</td><td class="v">${show(row.value)}</td></tr>`).join("")}${byHand.map((label) => `<tr><td>${show(label)}</td><td><small>Write by hand</small></td></tr>`).join("")}</table>
${attachments.length ? `<p><b>Attach these papers</b></p><ul>${attachments.map((paper) => `<li>[&nbsp;&nbsp;] ${show(paper)}</li>`).join("")}</ul>` : ""}
<div class="sign"><span>Date: ______________</span><span>Signature or thumb impression: ______________</span></div>
<footer>Filled with the help of ArjiMitra, an AI tool that can make mistakes. Check every detail before you submit this form.</footer>
</body></html>`;
}

function show(text: string): string {
  const safe = text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  return safe.replace(/\[[^\]]+\]/g, (blank) => `<span class="blank">${blank}</span>`);
}
