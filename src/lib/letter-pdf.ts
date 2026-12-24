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
  const html = await letterHtml(letter, code);
  const browser = await launch();
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "load", timeout: 20_000 });
    return await page.pdf({ format: "A4", printBackground: true, timeout: 20_000 });
  } finally {
    await browser.close();
  }
}

async function launch(): Promise<Browser> {
  // On a computer, use the Chrome that is installed. On the server, use the one that comes with the app.
  if (process.env.CHROME_PATH) return puppeteer.launch({ executablePath: process.env.CHROME_PATH });
  if (process.platform !== "linux") return puppeteer.launch({ channel: "chrome" });
  const { default: chromium } = await import("@sparticuz/chromium");
  return puppeteer.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: "shell" });
}

export async function letterHtml(letter: Letter, code: LanguageCode): Promise<string> {
  const { dir } = getLanguage(code);
  const all = JSON.stringify(letter);
  const used = FONTS.filter(([, script]) => script.test(all));
  const faces = await Promise.all(
    used.flatMap(([file]) =>
      [400, 700].map(async (weight) => {
        const data = await readFile(path.join(process.cwd(), "assets/fonts", `${file}-${weight}.woff2`), "base64");
        return `@font-face{font-family:"${file}";font-weight:${weight};src:url(data:font/woff2;base64,${data}) format("woff2")}`;
      }),
    ),
  );
  const lines = (texts: string[]) => texts.map(show).join("<br>");
  // The policy blocks scripts and all network access, whatever the text contains.
  return `<!doctype html><html lang="${code}" dir="${dir}"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; font-src data:">
<style>
${faces.join("\n")}
@page{margin:22mm 20mm}
body{margin:0;font:12pt/${dir === "rtl" ? 2.2 : 1.6} ${used.map(([file]) => `"${file}"`).join(",")},sans-serif;color:#000;overflow-wrap:anywhere}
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

function show(text: string): string {
  const safe = text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  return safe.replace(/\[[^\]]+\]/g, (blank) => `<span class="blank">${blank}</span>`);
}
