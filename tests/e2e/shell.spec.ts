import { expect, fits, open, openForm, say, test } from "./app";

test("the first visit opens Home at once, and asks for consent only when the voice or AI is used", async ({ page, calls }) => {
  await page.goto("/");
  await expect(page.locator("[data-sample]")).toHaveCount(3);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText("2G", { exact: false })).toHaveCount(0);
  await expect(page.locator("[data-privacy]")).toContainText("Never share real OTPs");
  for (const name of ["Open menu", "Back", "Forward"]) await expect(page.getByRole("button", { name, exact: true })).toBeVisible();
  await expect(page.locator("[data-profile-pill]")).toHaveAttribute("aria-label", /Guest/);
  await fits(page);

  await page.locator("[data-language-bar]").getByRole("button", { name: "Hinglish" }).click();
  await expect(page.locator("main h1")).toHaveText("Aapko kis kaam mein madad chahiye?");
  await page.reload();
  await expect(page.locator("header select")).toHaveValue("hinglish");
  await page.getByRole("button", { name: /Aur bhashayein/ }).click();
  await expect(page.locator("[data-language-bar] li")).toHaveCount(14);
  await fits(page);
  await page.locator("[data-language-bar] li").getByRole("button", { name: "English", exact: true }).click();

  // Saying no sends nothing and shows no error. Saying yes is remembered.
  await say(page, "I want to fill a form");
  const dialog = page.locator("[data-consent]");
  await dialog.getByRole("button", { name: /Cancel/ }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator("main").getByRole("alert")).toHaveText("");
  expect(calls).toEqual([]);
  await say(page, "I want to fill a form");
  await dialog.getByRole("button", { name: "I agree & continue" }).click();
  await expect(page).toHaveURL(/\/form$/);
  await page.reload();
  await page.locator("[data-listen]").first().click();
  await expect.poll(() => calls).toContain("/api/speak");
  await expect(dialog).toBeHidden();
});

test("browsing and filling a sample form never asks for consent", async ({ page, calls }) => {
  await page.goto("/");
  await openForm(page, "bank");
  await say(page, "Ramesh Patil");
  await expect(page.locator("[data-confirm]")).toBeVisible();
  await page.goto("/understand?sample=water-bill");
  await expect(page.getByRole("button", { name: "Explain this paper" })).toBeVisible();
  await page.goto("/history");
  await expect(page.locator("main li")).toHaveCount(1);
  await expect(page.locator("[data-consent]")).toBeHidden();
  expect(calls).toEqual([]);
});

test("every screen has the same header, and Back and Forward work", async ({ page }) => {
  await open(page, "/");
  for (const path of ["/", "/understand", "/form", "/letter", "/history", "/login"]) {
    await page.goto(path);
    const header = page.locator("[data-app-header]");
    await expect(header).toHaveCSS("background-color", "rgb(30, 42, 105)");
    expect((await header.boundingBox())?.height).toBe(56);
    await expect(page.locator("main h1")).toBeVisible();
    await fits(page);
  }
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page).toHaveURL(/\/history$/);
  await page.getByRole("button", { name: "Forward", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
});

test("Back leads home when someone arrives on a deep link", async ({ page }) => {
  await open(page, "/letter");
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page).toHaveURL(/3100\/$/);
  await expect(page.locator("main h1")).toBeVisible();
});

test("the menu shows where you are, what is saved, and closes in every way", async ({ page }) => {
  await open(page, "/login");
  await page.locator("[data-profile=ramesh]").click();
  await expect(page).toHaveURL(/\/history$/);
  await expect(page.locator("[data-profile-pill]")).toHaveAttribute("aria-label", /Ramesh Patil/);
  await page.locator("header select").selectOption("en-IN");
  const open_ = page.getByRole("button", { name: "Open menu" });
  const menu = page.getByRole("dialog", { name: "Open menu" });
  await open_.click();
  await expect(menu.getByRole("link", { name: /Saved work/ })).toHaveAttribute("aria-current", "page");
  await expect(menu.locator("[data-saved-count]")).toHaveText("3");
  await expect(menu.getByText("5/10")).toBeVisible();
  await expect(menu.getByText("Scam warning", { exact: false })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await open_.click();
  await page.mouse.click(page.viewportSize()!.width - 5, 300);
  await expect(menu).toBeHidden();
  await open_.click();
  await menu.getByRole("link", { name: "Fill a form" }).click();
  await expect(menu).toBeHidden();
  await expect(page).toHaveURL(/\/form$/);
});
