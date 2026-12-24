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

  // One place to change the language, readable by someone who knows no English.
  await expect(page.locator("main").getByRole("button", { name: "मराठी" })).toHaveCount(0);
  await expect(page.locator("[data-language-pill]")).toContainText(/English \/\s*भाषा/);
  await page.locator("header select").selectOption("hinglish");
  await expect(page.locator("[data-language-pill]")).toContainText("Hinglish");
  await expect(page.locator("header select option")).toHaveCount(14);
  await expect(page.locator("main h1")).toHaveText("Aapko kis kaam mein madad chahiye?");
  await page.reload();
  await expect(page.locator("header select")).toHaveValue("hinglish");
  await fits(page);
  await page.locator("header select").selectOption("en-IN");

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

test("from a deep link, Back leads home and Forward returns", async ({ page }) => {
  await open(page, "/login");
  await page.locator("[data-profile=ramesh]").click();
  await expect(page).toHaveURL(/\/history$/);
  await page.locator("header select").selectOption("en-IN");
  await page.evaluate(() => sessionStorage.removeItem("arjimitra.nav"));
  await page.goto("/form/demo-electricity");
  const back = page.getByRole("button", { name: "Back", exact: true });
  const forward = page.getByRole("button", { name: "Forward", exact: true });
  for (let round = 0; round < 2; round++) {
    await expect(page.locator("[data-paper], [data-progress]").first()).toBeVisible();
    await expect(forward).toHaveAttribute("aria-disabled", "true");
    await back.click();
    await expect(page).toHaveURL(/3100\/$/);
    await expect(back).toHaveAttribute("aria-disabled", "true");
    await expect(forward).toHaveAttribute("aria-disabled", "false");
    await forward.click();
    await expect(page).toHaveURL(/\/form\/demo-electricity$/);
  }
  for (const button of [back, forward]) expect((await button.boundingBox())!.width).toBeGreaterThanOrEqual(36);
});

test("Back and Forward follow the browser's own buttons, a reload and a repeated screen", async ({ page }) => {
  await open(page, "/");
  const forward = page.getByRole("button", { name: "Forward", exact: true });
  const back = page.getByRole("button", { name: "Back", exact: true });
  await page.locator("main").getByRole("link", { name: "Fill a form" }).click();
  await expect(page).toHaveURL(/\/form$/);
  await page.locator("[data-app-header]").getByRole("link", { name: "ArjiMitra" }).click();
  await expect(page).toHaveURL(/3100\/$/);
  await expect(forward).toHaveAttribute("aria-disabled", "true");
  await page.goBack();
  await expect(page).toHaveURL(/\/form$/);
  await expect(forward).toHaveAttribute("aria-disabled", "false");
  await page.reload();
  await expect(forward).toHaveAttribute("aria-disabled", "false");
  await back.click();
  await expect(page).toHaveURL(/3100\/$/);
  await expect(back).toHaveAttribute("aria-disabled", "true");
  await forward.click();
  await expect(page).toHaveURL(/\/form$/);
  await forward.click();
  await expect(page).toHaveURL(/3100\/$/);
  await expect(forward).toHaveAttribute("aria-disabled", "true");
});

test("the menu opened far down a long page is whole, see-through behind, and leaves the next page clean", async ({ page }) => {
  await open(page, "/login");
  await page.locator("[data-profile=sunita]").click();
  await expect(page).toHaveURL(/\/history$/);
  await page.locator("header select").selectOption("en-IN");
  await page.goto("/letter/demo-letter");
  await expect(page.locator("[data-export=pdf]")).toBeVisible();
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight * 0.85));
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(300);
  await page.getByRole("button", { name: "Open menu" }).click();
  const menu = page.getByRole("dialog", { name: "Open menu" });
  await menu.evaluate((node) => Promise.all(node.getAnimations().map((animation) => animation.finished)));
  const view = page.viewportSize()!;
  const box = (await menu.boundingBox())!;
  expect({ x: box.x, y: box.y, height: box.height }).toEqual({ x: 0, y: 0, height: view.height });
  expect(await page.evaluate(() => getComputedStyle(document.querySelector("[data-backdrop]")!).backgroundColor)).toMatch(/0\.4\)$/);
  await menu.getByRole("link", { name: "Understand a paper" }).click();
  await expect(page).toHaveURL(/\/understand$/);
  await expect(menu).toBeHidden();
  await expect(page.locator("main h1")).toBeInViewport();
  expect(await page.evaluate(() => [scrollY, document.body.style.overflow, document.querySelector("[data-app]")!.hasAttribute("inert")])).toEqual([0, "", false]);
});

test("every screen starts at its top, below the header, even after a reload", async ({ page }) => {
  await open(page, "/");
  for (const path of ["/", "/understand", "/form", "/letter", "/history", "/login"]) {
    await page.goto(path);
    await page.evaluate(() => scrollTo(0, 9999));
    await page.reload();
    const title = page.locator("main h1");
    await expect(title).toBeVisible();
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
    expect((await title.boundingBox())!.y).toBeGreaterThanOrEqual(56);
  }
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

test("the person's own paper or words always come before the samples", async ({ page }) => {
  await open(page, "/");
  for (const path of ["/", "/form", "/understand", "/letter"]) {
    await page.goto(path);
    const own = page.locator("[data-intake]");
    await expect(own).toBeVisible();
    const bottom = (box: { y: number; height: number } | null) => box!.y + box!.height;
    const samples = page.locator("[data-sample], [data-sample-notice]");
    if (path !== "/letter") {
      await expect(samples.first()).toBeVisible();
      expect(bottom(await own.boundingBox()), path).toBeLessThan((await samples.first().boundingBox())!.y);
    }
    // Pictures are for the eye only.
    expect(await page.locator("main").evaluate((main) => /\p{Extended_Pictographic}/u.test(main.innerHTML.replace(/<span aria-hidden="true"[^>]*>[^<]*<\/span>/g, "").replace(/<[^>]*>/g, ""))), path).toBe(false);
  }
});
