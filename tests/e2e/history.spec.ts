import { expect, fill, fits, open, openForm, test } from "./app";

test("a demo profile resumes, renames and deletes work, and keeps it after a reload", async ({ page }) => {
  await open(page, "/login");
  await page.locator("[data-profile=ramesh]").click();
  await expect(page).toHaveURL(/\/history$/);
  await expect(page.locator("main li:visible")).toHaveCount(3);
  await page.locator("header select").selectOption("en-IN");
  await fits(page);
  await page.getByRole("link", { name: /Savings Account Opening Form/ }).click();
  await expect(page.getByRole("heading", { name: "Email" })).toBeVisible();
  await expect(page.locator("[data-progress]")).toContainText("5 / 10");
  await page.goBack();

  const scam = page.locator("main li:visible", { hasText: "Electricity Disconnection Notice" });
  await expect(scam).toContainText("Scam warning");
  await scam.getByRole("button", { name: "Rename" }).click();
  await scam.getByRole("textbox").fill("Fake notice");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("searchbox").fill("fake");
  await expect(page.locator("main li:visible")).toHaveCount(1);
  await page.locator("main li:visible").getByRole("button", { name: "Delete" }).click();
  await page.getByRole("alert").getByRole("button", { name: "Delete" }).click();
  await page.reload();
  await expect(page.locator("main li:visible")).toHaveCount(2);
  await page.getByRole("button", { name: "Delete all my saved work" }).click();
  await page.getByRole("alert").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Nothing is saved yet", { exact: false })).toBeVisible();
});

test("Sunita has a letter in two languages, and the sandbox is empty", async ({ page }) => {
  await open(page, "/login");
  await page.locator("[data-profile=sunita]").click();
  await page.getByRole("link", { name: /Water Bill Dispute Letter/ }).click();
  await expect(page.getByText("Objection to water bill", { exact: false }).first()).toBeVisible();
  await expect(page.getByText("पानी के बिल पर आपत्ति", { exact: false }).first()).toBeVisible();
  await page.goto("/login");
  await page.locator("[data-profile=judge]").click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/history");
  await expect(page.getByText("Nothing is saved yet", { exact: false })).toBeVisible();
});

test("guest work is forgotten with the tab unless it is kept", async ({ page, context }) => {
  await open(page, "/");
  await openForm(page, "bank");
  await fill(page, "Ramesh Patil");
  const stored = () => page.evaluate(() => localStorage.getItem("arjimitra.saved.1.guest") ?? "");
  expect(await stored()).not.toContain("Ramesh Patil");
  await page.goto("/history");
  await page.getByRole("checkbox").check();
  expect(await stored()).toContain("Ramesh Patil");
  const second = await context.newPage();
  await second.route("**/api/**", (route) => route.fulfill({ json: { audio: [] } }));
  await open(second, "/history");
  await expect(second.locator("main li:visible")).toHaveCount(1);
  await page.getByRole("checkbox").uncheck();
  expect(await stored()).not.toContain("Ramesh Patil");
});

test("the manifest and old addresses work", async ({ page, request }) => {
  const manifest = await request.get("/manifest.json");
  expect(await manifest.json()).toMatchObject({ name: "ArjiMitra", display: "standalone" });
  await open(page, "/home");
  await expect(page).toHaveURL(/\/$/);
});
