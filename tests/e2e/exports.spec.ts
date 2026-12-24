import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { expect, open, test } from "./app";

async function profile(page: Page, name: string, path: string) {
  await open(page, "/login");
  await page.locator(`[data-profile=${name}]`).click();
  await expect(page).toHaveURL(/\/history$/);
  await page.locator("header select").selectOption("en-IN");
  await page.goto(path);
}

const button = (page: Page, name: string) => page.locator(`[data-export=${name}]`);

/** WhatsApp itself is never opened: only the address is checked. */
async function checkWhatsApp(page: Page, words: string) {
  await page.context().route("https://wa.me/**", (route) => route.fulfill({ body: "" }));
  const link = button(page, "whatsapp");
  const href = (await link.getAttribute("href"))!;
  expect(href.startsWith("https://wa.me/?text=")).toBe(true);
  const message = new URL(href).searchParams.get("text")!;
  expect(message).toContain(words);
  expect(message.length).toBeLessThanOrEqual(1800);
  await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  const popup = page.waitForEvent("popup");
  await link.click();
  await (await popup).close();
  await expect(page.locator("[data-toast]")).toContainText("Opened WhatsApp");
  await expect(page.getByText("press Send yourself", { exact: false })).toBeVisible();
}

test("every way to export a finished form works and says so", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await profile(page, "ramesh", "/form/demo-electricity");
  await button(page, "copy").click();
  await expect(button(page, "copy")).toHaveText("✓ Copied");
  await expect(page.locator("[data-toast]")).toContainText("Copied to clipboard");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("PIN Code: 411038");
  await expect(button(page, "copy")).toHaveText(/Copy$/, { timeout: 4000 });

  const url = page.url();
  const scroll = await page.evaluate(() => scrollY);
  const text = page.waitForEvent("download");
  await button(page, "text").click();
  await expect(button(page, "text")).toHaveText("✓ Downloaded");
  const file = await text;
  expect(file.suggestedFilename()).toBe("arjimitra-form.txt");
  expect(await readFile(await file.path(), "utf8")).toContain("Ramesh Patil");
  expect(page.url()).toBe(url);
  expect(await page.evaluate(() => scrollY)).toBe(scroll);

  const pdf = page.waitForEvent("download", { timeout: 40_000 });
  await button(page, "pdf").click();
  await expect(button(page, "pdf")).toHaveText("✓ PDF downloaded", { timeout: 40_000 });
  expect((await readFile(await (await pdf).path())).subarray(0, 5).toString()).toBe("%PDF-");
  await checkWhatsApp(page, "New Domestic Electricity Connection");
});

test("a letter's exports work and say so", async ({ page }) => {
  await profile(page, "sunita", "/letter/demo-letter");
  await button(page, "copy").click();
  await expect(button(page, "copy")).toHaveText("✓ Copied");
  const pdf = page.waitForEvent("download", { timeout: 40_000 });
  await button(page, "pdf").click();
  await expect(button(page, "pdf")).toHaveText("✓ PDF downloaded", { timeout: 40_000 });
  expect((await pdf).suggestedFilename()).toBe("arjimitra-letter.pdf");
  await checkWhatsApp(page, "Objection to water bill");
});

test("copying still works when the browser refuses the clipboard", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.clipboard.writeText = () => Promise.reject(new DOMException("no focus", "NotAllowedError"));
  });
  await profile(page, "ramesh", "/form/demo-electricity");
  await button(page, "copy").click();
  await expect(button(page, "copy")).toHaveText("✓ Copied");
  await expect(page.locator("main").getByRole("alert").filter({ hasText: /./ })).toHaveCount(0);
});

test("the message about an export never covers a button of the questions", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await profile(page, "ramesh", "/form/demo-electricity");
  const boxes = async (names: RegExp[]) => {
    await button(page, "copy").click();
    const toast = page.locator("[data-toast] p");
    await expect(toast).toBeVisible();
    // Only what the person can see counts: the browser scrolls to the copy button first.
    const message = (await toast.boundingBox())!;
    const header = (await page.locator("[data-app-header]").boundingBox())!;
    expect(message.y).toBeGreaterThan(header.y + header.height);
    for (const name of names) {
      const other = (await page.getByRole("button", { name }).first().boundingBox())!;
      const apart = other.x + other.width <= message.x || message.x + message.width <= other.x || other.y + other.height <= message.y || message.y + message.height <= other.y;
      expect(apart, String(name)).toBe(true);
    }
    await expect(toast).toBeHidden({ timeout: 4000 });
  };
  await boxes([/^Next/, /Previous$/]);
});
