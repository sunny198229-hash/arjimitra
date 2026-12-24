import { expect, fits, open, test } from "./app";

const WITH = ["/", "/understand", "/form", "/letter", "/history", "/login", "/privacy", "/terms"];

test("the footer ends every main screen, and stays away from an open form", async ({ page }) => {
  await open(page, "/login");
  await page.locator("[data-profile=ramesh]").click();
  await expect(page).toHaveURL(/\/history$/);
  for (const path of WITH) {
    await page.goto(path);
    await expect(page.locator("[data-footer]"), path).toHaveCount(1);
    // It starts below the first screen, so it never crowds the work.
    expect((await page.locator("[data-footer]").boundingBox())!.y).toBeGreaterThanOrEqual(page.viewportSize()!.height);
    // The bar at the bottom of a phone never covers the last links.
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const last = (await page.locator("[data-footer] a").last().boundingBox())!;
    const bar = await page.locator("[data-bottom-nav]").boundingBox();
    if (bar) expect(last.y + last.height, path).toBeLessThanOrEqual(bar.y);
  }
  await page.goto("/form/demo-bank");
  await expect(page.locator("[data-progress]")).toBeVisible();
  await expect(page.locator("[data-footer]")).toHaveCount(0);
  await page.getByRole("button", { name: "मेनू", exact: false }).or(page.locator("[data-app-header] [aria-haspopup=dialog]")).first().click();
  await expect(page.getByRole("dialog").locator('a[href="/privacy"]')).toBeVisible();
  await page.getByRole("dialog").locator('a[href="/terms"]').click();
  await expect(page).toHaveURL(/\/terms$/);
  await expect(page.locator("[data-footer]")).toHaveCount(1);
});

test("every footer link leads somewhere real", async ({ page }) => {
  await open(page, "/");
  const links = await page.locator("[data-footer] a").evaluateAll((all) => all.map((a) => ({ href: a.getAttribute("href")!, target: a.getAttribute("target"), rel: a.getAttribute("rel") })));
  expect(links.length).toBeGreaterThanOrEqual(20);
  for (const { href, target, rel } of links) {
    expect(href).not.toMatch(/example\.com|\[|^#?$|kivi/i);
    if (href.startsWith("mailto:")) expect(href).toMatch(/^mailto:[\w.]+@[\w.]+\.\w+$/);
    else if (href.startsWith("https:")) {
      expect(href).toMatch(/^https:\/\/www\.linkedin\.com\/in\/[\w-]+\/$/);
      expect([target, rel]).toEqual(["_blank", "noopener noreferrer"]);
    } else {
      expect((await page.request.get(href)).status(), href).toBe(200);
      const [path, id] = href.split("#");
      if (!id) continue;
      await page.goto(path!);
      await expect(page.locator(`#${id}`), href).toHaveCount(1);
    }
  }
});

test("footer links to a promise stop at that promise, in any language", async ({ page }) => {
  for (const language of ["en-IN", "hi-IN"]) {
    await open(page, "/", language);
    await page.evaluate((code) => localStorage.setItem("arjimitra.language", code), language);
    await page.goto("/");
    for (const id of ["honest-ai", "demo-safety", "storage"]) {
      await page.goto("/");
      await page.locator(`[data-footer] a[href="/privacy#${id}"]`).first().click();
      await expect(page).toHaveURL(new RegExp(`/privacy#${id}$`));
      await expect.poll(async () => (await page.locator(`#${id}`).boundingBox())!.y).toBeLessThan(200);
      expect((await page.locator(`#${id}`).boundingBox())!.y).toBeGreaterThanOrEqual(50);
    }
  }
});

test("the footer changes the language, goes back to the top, and opens samples", async ({ page }) => {
  await open(page, "/");
  const languages = page.locator("[data-footer-languages] button");
  await expect(languages).toHaveCount(14);
  for (const [name, code, dir] of [["मराठी", "mr-IN", "ltr"], ["اردو", "ur-IN", "rtl"], ["English", "en-IN", "ltr"]] as const) {
    await languages.filter({ hasText: name }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", code);
    await expect(page.locator("html")).toHaveAttribute("dir", dir);
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
    await fits(page);
  }
  await page.goto("/understand");
  await page.locator('[data-footer] a[href="/understand?sample=scam-electricity"]').click();
  await expect(page.locator("main article")).toContainText("ELECTRICITY DISCONNECTION");
  await expect.poll(() => page.evaluate(() => scrollY)).toBeLessThan(80);
  await page.goto("/form");
  await page.locator('[data-footer] a[href="/form?sample=scholarship"]').click();
  await expect(page).toHaveURL(/\/form\/[0-9a-f-]{36}/);
  await expect(page.locator("[data-progress]")).toContainText("0 / 10");
});
