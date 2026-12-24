import { readFile } from "node:fs/promises";
import { expect, fill, fits, open, openForm, say, yes, test } from "./app";

test("the electricity form goes from empty to filled, and wrong answers are explained", async ({ page, calls }) => {
  await open(page, "/");
  await openForm(page, "electricity");
  await expect(page.locator("[data-progress]")).toContainText("0 / 9");
  await fill(page, "Ramesh Patil");
  await expect(page.locator("[data-mini]")).toContainText("Ramesh Patil");
  await fill(page, "Suresh Patil");
  await fill(page, "Flat 4, Shanti Nagar");
  await fill(page, "Near Ganesh Mandir");
  await say(page, "123");
  await expect(page.getByText("A PIN code must be 6 digits")).toBeVisible();
  await fill(page, "411038");
  await say(page, "98765");
  await expect(page.getByText("A mobile number must have 10 digits.")).toBeVisible();

  // Skipping a needed detail never counts as filled.
  await page.getByRole("button", { name: "Skip" }).click();
  await page.getByRole("button", { name: "Single phase", exact: false }).click();
  await yes(page);
  await fill(page, "3");
  await page.getByRole("button", { name: "Owner", exact: false }).click();
  await yes(page);
  await expect(page.locator("[data-pending]")).toBeVisible();
  await expect(page.locator("[data-progress]")).toHaveAttribute("data-progress", "pending");
  await page.getByRole("button", { name: "Fill now" }).click();
  await fill(page, "9000000001");
  await expect(page.locator("[data-progress]")).toHaveAttribute("data-progress", "complete");
  await expect(page.getByRole("heading", { name: /All needed details are filled/ })).toBeVisible();
  await fits(page);

  const text = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download as text" }).click();
  expect(await readFile(await (await text).path(), "utf8")).toContain("9000000001");
  await expect(page.getByText("✓ Downloaded")).toBeVisible();
  const pdf = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF" }).click();
  expect((await readFile(await (await pdf).path())).subarray(0, 5).toString()).toBe("%PDF-");
  await expect(page.getByRole("link", { name: /WhatsApp/ })).toHaveAttribute("href", /^https:\/\/wa\.me\/\?text=/);
  expect(calls.filter((c) => c !== "/api/speak" && c !== "/api/form/pdf")).toEqual([]);
});

test("Aadhaar-like numbers are masked", async ({ page }) => {
  await open(page, "/form");
  await page.getByRole("button", { name: "Open a savings account" }).click();
  await expect(page.locator("[data-progress]")).toBeVisible();
  await say(page, "2345 6789 0124");
  await expect(page.locator("[data-confirm]")).toContainText("0124");
  await expect(page.locator("[data-confirm]")).not.toContainText("2345");
});

test("languages change mid-form without losing answers, and back and forward work", async ({ page }) => {
  await open(page, "/");
  await openForm(page, "bank");
  await fill(page, "Ramesh Patil");
  await say(page, "Suresh Patil");
  for (const [code, dir] of [["mr-IN", "ltr"], ["ur-IN", "rtl"], ["en-IN", "ltr"]] as const) {
    await page.locator("header select").selectOption(code);
    await expect(page.locator("html")).toHaveAttribute("dir", dir);
    await expect(page.locator("[data-confirm]")).toContainText("Suresh Patil");
    await expect(page.locator("[data-field=name]")).toContainText("Ramesh Patil");
    await fits(page);
  }
  await yes(page);
  await expect(page).toHaveURL(/step=3/);
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Father's or mother's name" })).toBeVisible();
  await page.goForward();
  await expect(page.getByRole("heading", { name: "Date of birth" })).toBeVisible();
  await page.reload();
  await expect(page.locator("[data-progress]")).toContainText("2 / 10");
});

test("a question about the form is answered without losing the place", async ({ page }) => {
  await open(page, "/");
  await openForm(page, "bank");
  await page.getByRole("button", { name: "Ask about this form" }).click();
  await say(page, "What is the fee?");
  await expect(page.getByText("This form does not say.")).toBeVisible();
  await page.getByRole("button", { name: "Continue filling" }).click();
  await expect(page.getByRole("heading", { name: "Full name" })).toBeVisible();
});

test("a photo of a blank form becomes a form to fill", async ({ page }) => {
  await open(page, "/form");
  await page.locator('input[type="file"]').last().setInputFiles("samples/electricity-notice.png");
  await page.getByRole("button", { name: "Start filling" }).click();
  await expect(page.getByRole("heading", { name: "Name of applicant" })).toBeVisible({ timeout: 15_000 });
  await fill(page, "Ramesh Patil");
  await expect(page.locator("[data-progress]")).toHaveAttribute("data-progress", "complete");
  await page.getByRole("button", { name: /Your form/ }).click();
  await expect(page.getByText("Aadhaar No", { exact: false })).toBeVisible();
});

test("a blocked microphone explains itself and typing still works", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException("blocked", "NotAllowedError"));
  });
  await open(page, "/");
  await page.locator("[data-mic]").click();
  await expect(page.locator("[data-mic]")).toHaveAttribute("data-mic", "blocked");
  await expect(page.getByText("The microphone is blocked", { exact: false })).toBeVisible();
  await say(page, "I want to fill a form");
  await expect(page).toHaveURL(/\/form$/);
});

test("saving data stops speech nobody asked for, and is remembered", async ({ page, calls }) => {
  await open(page, "/");
  await page.getByRole("button", { name: "Save data" }).click();
  await page.reload();
  await expect(page.getByRole("button", { name: "Save data" })).toHaveAttribute("aria-pressed", "true");
  calls.length = 0;
  await openForm(page, "bank");
  await fill(page, "Ramesh Patil");
  expect(calls).toEqual([]);
  await page.getByRole("button", { name: "Listen" }).first().click();
  await expect.poll(() => calls).toEqual(["/api/speak"]);
});

test("a language without a voice asks for one only after a tap on Listen", async ({ page, calls }) => {
  await open(page, "/form", "ur-IN");
  await expect(page.locator("main h1")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "سنیں" }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: "हिन्दी" }).click();
  await expect.poll(() => calls).toEqual(["/api/speak"]);
});
