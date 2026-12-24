import type { Page } from "@playwright/test";
import { expect, fits, open, test } from "./app";

/** Names and short forms that are the same in every language */
const SAME = /^(ArjiMitra|Sarvam|WhatsApp|PDF|OTP|OTPs|PIN|KYC|UPI|JPG|PNG|Aadhaar|English|Hinglish|Enter|Shift|Hack|Code|Clash|LinkedIn|name|example|com)$/i;

/** English words a person would see, outside the paper's own words and names. */
const leaks = (page: Page) =>
  page.evaluate((same) => {
    const kept = new RegExp(same, "i");
    const found: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement!;
      if (!parent.checkVisibility() || parent.closest("script, style, option, [aria-hidden=true]")) continue;
      const mode = parent.closest("[translate]")?.getAttribute("translate");
      if (mode === "no" || parent.closest('[lang="en"], [lang="en-IN"]')?.matches(":not(html)")) continue;
      const words = (node.textContent!.match(/[A-Za-z]{3,}/g) ?? []).filter((word) => !kept.test(word));
      if (words.length) found.push(node.textContent!.trim());
    }
    return found;
  }, SAME.source);

const PATHS = {
  ramesh: ["/", "/understand", "/understand?sample=water-bill", "/understand/demo-scam", "/form", "/form/demo-bank", "/form/demo-bank?step=11", "/form/demo-bank?step=6&tab=form", "/form/demo-electricity", "/letter", "/history", "/login", "/privacy", "/terms"],
  sunita: ["/letter/demo-letter"],
};

for (const language of ["hi-IN", "mr-IN", "ur-IN", "bn-IN", "ta-IN", "od-IN", "as-IN"]) {
  test(`${language}: no screen leaves English behind`, async ({ page }) => {
    for (const [profile, paths] of Object.entries(PATHS)) {
      await open(page, "/login");
      await page.locator(`[data-profile=${profile}]`).click();
      await expect(page).toHaveURL(/\/history$/);
      await page.evaluate((code) => localStorage.setItem("arjimitra.language", code), language);
      for (const path of paths) {
        await page.goto(path);
        await expect(page.locator("html")).toHaveAttribute("dir", language === "ur-IN" ? "rtl" : "ltr");
        await expect(page.locator("main :is(h1, h2):visible").first()).toBeVisible();
        // The demo papers were explained in one language. A button offers the others.
        if (path !== "/understand/demo-scam") expect(await leaks(page), path).toEqual([]);
        await fits(page);
      }
    }
    await page.getByRole("button", { name: /./ }).first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
    expect(await leaks(page), "menu").toEqual([]);
  });
}

test("Hinglish shows Hinglish, not English, on the form", async ({ page }) => {
  await open(page, "/form", "hinglish");
  await page.locator("[data-sample=bank]").click();
  await expect(page.locator("[data-progress]")).toBeVisible();
  const text = await page.locator("main").evaluate((main) => main.textContent!);
  for (const english of ["Enter sends", "Attach these papers", "Signature or thumb", "Use made-up details", "Ask about this form", "Tap to change"]) expect(text).not.toContain(english);
});
