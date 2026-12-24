import { expect, fill, fits, open, openForm, test } from "./app";

test("questions and the form sit side by side, and an answer lands on the form", async ({ page }) => {
  await open(page, "/");
  await fits(page);
  await openForm(page, "scholarship");
  await expect(page.locator("[data-progress]")).toBeVisible();
  await expect(page.locator("[data-field=name]")).toBeVisible();
  await fill(page, "Ramesh Patil");
  await expect(page.locator("[data-field=name]")).toContainText("Ramesh Patil");
  await page.locator("[data-field=name]").click();
  await expect(page.getByRole("heading", { name: "Full name" })).toBeVisible();
  await fits(page);
});
