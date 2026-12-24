import type { Page } from "@playwright/test";
import { expect, fits, test } from "./app";

/** Every screen, on every size of phone, tablet and laptop, in a long script and in one that runs right to left. */
const SIZES = [[320, 568], [360, 800], [390, 844], [430, 932], [768, 1024], [1440, 900]] as const;
const PAGES = {
  ramesh: ["/", "/understand", "/understand?sample=water-bill", "/understand/demo-scam", "/form", "/form/demo-bank", "/form/demo-bank?step=6&tab=form", "/form/demo-electricity", "/letter", "/history", "/login", "/privacy", "/terms"],
  sunita: ["/understand/demo-water", "/letter/demo-letter"],
};

/** Buttons and links that are too small for a finger. Links inside a sentence do not count. */
const small = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("button, a, select, textarea, input:not([type=checkbox], [type=file]), summary")]
      .filter((el) => el.checkVisibility({ visibilityProperty: true }) && !el.classList.contains("sr-only"))
      .map((el) => ({ el, box: el.getBoundingClientRect() }))
      .filter(({ el, box }) => box.width > 0 && (box.height < 43.5 || box.width < 43.5 || ("mic" in el.dataset && box.width < 52)))
      .map(({ el, box }) => `${el.tagName} "${el.innerText.slice(0, 30)}" ${Math.round(box.width)}x${Math.round(box.height)}`),
  );

for (const language of ["en-IN", "hinglish", "mr-IN", "ur-IN"]) {
  for (const [profile, paths] of Object.entries(PAGES)) {
    test(`${language}, ${profile}: every screen fits every size and can be tapped`, async ({ page }) => {
      await page.goto("/login");
      await page.locator(`[data-profile=${profile}]`).click();
      await expect(page).toHaveURL(/\/history$/);
      await page.evaluate((code) => {
        localStorage.setItem("arjimitra.language", code);
        localStorage.setItem("arjimitra.consent.3", "yes");
      }, language);
      for (const path of paths) {
        await page.goto(path);
        await expect(page.locator("html")).toHaveAttribute("dir", language === "ur-IN" ? "rtl" : "ltr");
        await expect(page.locator("html")).not.toHaveAttribute("data-loading");
        for (const [width, height] of SIZES) {
          await page.setViewportSize({ width, height });
          await expect(page.locator("main :is(h1, h2):visible").first()).toBeVisible();
          await expect(page.locator("[data-app-header]")).toBeInViewport();
          await fits(page);
          expect(await small(page), `${path} at ${width}x${height}`).toEqual([]);
        }
      }
    });
  }
}
