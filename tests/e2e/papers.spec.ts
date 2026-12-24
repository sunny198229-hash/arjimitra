import { expect, fits, open, say, test } from "./app";

test("the fake notice shows a warning, the exact lines, and no reply button", async ({ page }) => {
  await open(page, "/");
  await page.locator("main").getByRole("link", { name: /Fake electricity notice/ }).click();
  await page.getByRole("button", { name: "Explain", exact: false }).first().click();
  await expect(page).toHaveURL(/\/understand\/[0-9a-f-]{36}/);
  await expect(page.getByText("discom.urgent99@okaxis").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Write a letter" })).toHaveCount(0);
  await fits(page);
});

test("a water bill leads to a question, a letter, and a PDF", async ({ page }) => {
  await open(page, "/understand?sample=water-bill");
  await page.getByRole("button", { name: "Explain", exact: false }).first().click();
  await expect(page).toHaveURL(/\/understand\/[0-9a-f-]{36}/);
  await say(page, "I paid the old bill.");
  await expect(page.getByText("Yes.", { exact: true })).toBeVisible();
  const paperUrl = page.url();
  await page.reload();
  await expect(page.getByText("Yes.", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Write a letter" }).click();
  await expect(page).toHaveURL(/\/letter$/);
  await expect(page.getByText("1 / 1")).toBeVisible();
  const carried = page.locator("[data-carried]");
  await expect(carried).toContainText("Details carried over from your paper");
  await expect(carried.locator("[data-fact=reference]")).toContainText("WS-DEMO-20417");
  await expect(carried.locator("[data-fact=amount]")).toContainText("4,200");
  await say(page, "Sunita Devi");
  await expect(page).toHaveURL(/\/letter\/[0-9a-f-]{36}/);
  await expect(page.locator("main").getByText("Objection to water bill", { exact: false }).first()).toBeVisible();
  await fits(page);
  const download = page.waitForEvent("download", { timeout: 40_000 });
  await page.getByRole("button", { name: "Download PDF" }).click();
  expect((await download).suggestedFilename()).toMatch(/\.pdf$/);
  await page.goBack();
  await expect(page).toHaveURL(paperUrl);

  await page.getByRole("button", { name: "Write a letter" }).click();
  await page.getByRole("button", { name: "Clear & start blank" }).click();
  await expect(carried).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Write a letter" })).toBeVisible();
  await page.reload();
  await expect(carried).toHaveCount(0);
});

test("changing the language keeps the paper and offers to explain it again", async ({ page, calls }) => {
  await open(page, "/understand?sample=bank-kyc");
  await page.getByRole("button", { name: "Explain", exact: false }).first().click();
  await expect(page).toHaveURL(/\/understand\/[0-9a-f-]{36}/);
  await page.locator("header select").selectOption("ur-IN");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await fits(page);
  await page.getByRole("button", { name: "اس زبان میں سمجھائیں" }).click();
  await expect.poll(() => calls.filter((c) => c === "/api/paper/explain").length).toBe(2);
});
