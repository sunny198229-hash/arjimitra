import { test as base, expect, type Page } from "@playwright/test";
import { demoSessions } from "../../src/lib/demo-profiles";
import { SAMPLE_NOTICES } from "../../src/lib/samples";
import type { LetterData, PaperData } from "../../src/lib/storage/session-store";

const saved = [...demoSessions("ramesh", 0), ...demoSessions("sunita", 0)];
const paper = (id: string) => {
  const { explanation, lines, partial } = saved.find((s) => s.id === id)!.data as PaperData;
  return { explanation, lines, partial };
};
const letter = (saved.find((s) => s.id === "demo-letter")!.data as LetterData).written;
const kyc = SAMPLE_NOTICES["bank-kyc"];

/** Made-up answers in the shape the real routes give. */
const ANSWERS: Record<string, (body: Record<string, unknown>) => unknown> = {
  "/api/speak": () => ({ audio: [] }),
  "/api/start": () => ({ task: "form" }),
  "/api/transcribe": () => ({ transcript: "Ramesh Patil" }),
  "/api/paper/explain": ({ sample }) =>
    sample === "scam-electricity"
      ? paper("demo-scam")
      : sample === "water-bill"
        ? paper("demo-water")
        : { lines: [...kyc], partial: false, explanation: { ...paper("demo-water").explanation, sender: null, wants: [], lastDate: null, amount: null, next: [], scam: [] } },
  "/api/paper/ask": ({ question }) => (String(question).includes("fee") ? { inPaper: false, answer: "", sources: [] } : { inPaper: true, answer: "Yes.", sources: [SAMPLE_NOTICES["water-bill"][13]] }),
  "/api/paper/read": () => ({ jobId: "6f1c7f0e-3f0a-4a53-9a55-0d5b3a4a1c11" }),
  "/api/paper/status": () => ({ state: "done", pagesRead: 1, pagesTotal: 1 }),
  "/api/letter/plan": ({ said }) => ({ purposeClear: true, missing: (said as unknown[]).length > 1 ? [] : ["name"] }),
  "/api/letter/write": ({ language }) => (language === "en-IN" ? { ...letter, own: letter.letter } : letter),
  "/api/form/read": () => ({
    title: "Library Membership Form",
    office: "Town Library",
    fields: [{ id: "f1", label: "Name of Applicant", own: { "en-IN": "Name of applicant" }, kind: "text" }],
    attachments: [],
    byHand: ["Aadhaar No"],
    lines: ["Library Membership Form"],
  }),
};

export type Calls = string[];

/** Every test fails if the page logs an error or calls a route that has no made-up answer. */
export const test = base.extend<{ calls: Calls }>({
  calls: [
    async ({ page }, use) => {
      const calls: Calls = [];
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
      await page.route("**/api/**", async (route) => {
        const path = new URL(route.request().url()).pathname;
        calls.push(path);
        // The PDF is made by our own server, without Sarvam.
        if (path === "/api/form/pdf" || path === "/api/letter/pdf") return route.continue();
        const answer = ANSWERS[path];
        if (!answer) {
          errors.push(`No made-up answer for ${path}`);
          return route.abort();
        }
        const isJson = route.request().headers()["content-type"]?.includes("json");
        return route.fulfill({ json: answer(isJson ? (route.request().postDataJSON() as Record<string, unknown>) : {}) });
      });
      await use(calls);
      // Chrome reports each request that fails while a test is offline on purpose.
      expect(errors.filter((error) => !error.includes("ERR_INTERNET_DISCONNECTED"))).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/** Opens a page as someone who already chose a language and agreed. */
export async function open(page: Page, path: string, language = "en-IN") {
  await page.addInitScript((code) => {
    if (localStorage.getItem("arjimitra.language")) return;
    localStorage.setItem("arjimitra.language", code);
    localStorage.setItem("arjimitra.consent.3", "yes");
  }, language);
  await page.goto(path);
}

export async function say(page: Page, text: string) {
  await page.locator("#typed").fill(text);
  await page.getByRole("button", { name: "Send", exact: true }).click();
}

/** Confirms an answer and waits for the next question. */
export async function yes(page: Page) {
  const before = await page.locator("main h1").innerText();
  await page.getByRole("button", { name: /Yes, correct/ }).click();
  await expect(page.locator("main h1")).not.toHaveText(before);
}

export async function fill(page: Page, text: string) {
  await say(page, text);
  await yes(page);
}

export async function openForm(page: Page, sample: string) {
  await page.locator(`[data-sample=${sample}]`).click();
  await expect(page.locator("[data-progress]")).toBeVisible();
}

/** Nothing may stick out sideways. */
export async function fits(page: Page) {
  const { scroll, view } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, view: innerWidth }));
  expect(scroll).toBeLessThanOrEqual(view);
}
