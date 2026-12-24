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
  await expect(page.locator("[data-badge=pending]:visible")).toHaveCount(0);
  await page.getByRole("button", { name: "Single phase", exact: false }).click();
  await yes(page);
  await fill(page, "3");
  await page.getByRole("button", { name: "Owner", exact: true }).click();
  await yes(page);
  await expect(page.locator("[data-pending]")).toBeVisible();
  await expect(page.locator("[data-badge=pending]:visible").first()).toContainText("8 / 9 — 1 pending");
  await expect(page.locator("[data-progress]")).toHaveAttribute("data-progress", "pending");
  await page.locator("[data-pending]").getByRole("button", { name: "Fill next pending" }).click();
  await fill(page, "9000000001");
  await expect(page.locator("[data-progress]")).toHaveAttribute("data-progress", "complete");
  await expect(page.getByRole("heading", { name: /All needed details are filled/ })).toBeVisible();
  await fits(page);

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
  await expect(page.locator("[data-question=parent]")).toBeVisible();
  await page.goForward();
  await expect(page.locator("[data-question=dob]")).toBeVisible();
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
  await expect(page.locator("[data-question=name]")).toBeVisible();
});

test("a photo of a blank form becomes a form to fill", async ({ page }) => {
  await open(page, "/form");
  await page.locator('input[type="file"]').setInputFiles("samples/electricity-notice.png");
  await page.getByRole("button", { name: "Start filling" }).click();
  await expect(page.getByRole("heading", { name: "What should I write for your Name of applicant?" })).toBeVisible({ timeout: 15_000 });
  await fill(page, "Ramesh Patil");
  await expect(page.locator("[data-progress]")).toHaveAttribute("data-progress", "complete");
  // On wide screens the form is already beside the questions.
  if (page.viewportSize()!.width < 1024) await page.getByRole("button", { name: /Your form/ }).click();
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

test("a language without a voice asks for one only after a tap on Listen", async ({ page, calls }) => {
  await open(page, "/form", "ur-IN");
  await expect(page.locator("main h1")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.locator("[data-listen]").first().click();
  await page.getByRole("dialog").getByRole("button", { name: "हिन्दी" }).click();
  await expect.poll(() => calls).toEqual(["/api/speak"]);
  await expect(page.locator("[data-voice-note]").first()).toContainText("हिन्दी");
});

for (const [language, name, answer, question] of [
  ["mr-IN", "majha naav Ramesh Patil aahe", "Ramesh Patil", "majha water bill jast alay, fee kiti aahe?"],
  ["bn-IN", "amar naam Anita Das", "Anita Das", "amar electricity bill beshi esheche, fee koto?"],
] as const) {
  test(`${language} mixed with English works in a form and in questions`, async ({ page }) => {
    const asked: Record<string, unknown>[] = [];
    page.on("request", (request) => {
      if (request.url().endsWith("/api/paper/ask")) asked.push(request.postDataJSON() as Record<string, unknown>);
    });
    const send = async (text: string) => {
      await page.locator("#typed").fill(text);
      await page.locator("#typed").press("Enter");
    };
    await open(page, "/form", language);
    await openForm(page, "bank");
    await send(name);
    // Only the name goes onto the form, not the sentence around it.
    await expect(page.locator("[data-confirm]")).toContainText(answer);
    await expect(page.locator("[data-confirm]")).not.toContainText(name);
    await page.locator("[data-confirm] button").first().click();
    await expect(page.locator("[data-field=name]")).toContainText(answer);

    await page.goto("/understand?sample=water-bill");
    await page.locator("main button.bg-leaf").last().click();
    await expect(page).toHaveURL(/\/understand\/[0-9a-f-]{36}/);
    await send(question);
    await expect.poll(() => asked.at(-1)).toMatchObject({ question, language });
    await expect(page.getByText(question)).toBeVisible();
    await fits(page);
  });
}
