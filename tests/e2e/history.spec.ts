import { expect, fill, fits, open, openForm, test } from "./app";

test("a demo profile resumes, renames and deletes work, and keeps it after a reload", async ({ page }) => {
  await open(page, "/login");
  await page.locator("[data-profile=ramesh]").click();
  await expect(page).toHaveURL(/\/history$/);
  await expect(page.locator("main li:visible")).toHaveCount(3);
  await page.locator("header select").selectOption("en-IN");
  await fits(page);
  await page.getByRole("link", { name: /Savings Account Opening Form/ }).click();
  await expect(page.locator("[data-question=email]")).toBeVisible();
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
  await page.getByRole("button", { name: "Delete all saved work" }).click();
  await page.getByRole("alert").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Nothing is saved yet", { exact: false })).toBeVisible();
});

test("Sunita has a letter in two languages, and the sandbox is empty", async ({ page }) => {
  await open(page, "/login");
  await page.locator("[data-profile=sunita]").click();
  await page.getByRole("link", { name: /Water Bill Dispute Letter/ }).click();
  await expect(page.locator("main").getByText("Objection to water bill", { exact: false }).first()).toBeVisible();
  await expect(page.getByText("पानी के बिल पर आपत्ति", { exact: false }).first()).toBeVisible();
  await page.goto("/login");
  await page.locator("[data-profile=judge]").click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/history");
  await expect(page.getByText("Nothing is saved yet", { exact: false })).toBeVisible();
});

test("guest work stays on this device, and private work goes with the tab", async ({ page }) => {
  await open(page, "/");
  await openForm(page, "bank");
  await fill(page, "Ramesh Patil");
  const stored = () => page.evaluate(() => localStorage.getItem("arjimitra.saved.1.guest") ?? "");
  expect(await stored()).toContain("Ramesh Patil");
  await page.goto("/history");
  await expect(page.locator("main li:visible")).toHaveCount(1);
  await page.getByRole("checkbox").uncheck();
  await expect(page.getByText("everything is forgotten", { exact: false })).toBeVisible();
  expect(await stored()).not.toContain("Ramesh Patil");
  await expect(page.locator("main li:visible")).toHaveCount(1);
});

test("the manifest and old addresses work", async ({ page, request }) => {
  const manifest = await request.get("/manifest.json");
  expect(await manifest.json()).toMatchObject({ name: "ArjiMitra", display: "standalone", theme_color: "#1E2A69" });
  for (const file of ["/icon-192.png", "/icon-512.png", "/sw.js"]) expect((await request.get(file)).status(), file).toBe(200);
  await open(page, "/home");
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", "/manifest.json");
  await expect(page).toHaveURL(/\/$/);
});

test("searching never flashes anything dark on the page", async ({ page }) => {
  await open(page, "/login");
  await page.locator("[data-profile=ramesh]").click();
  await expect(page).toHaveURL(/\/history$/);
  const search = page.getByRole("searchbox");
  /** The share of nearly black dots in the strip below the header */
  const dark = async () => {
    const picture = (await page.screenshot({ clip: { x: 0, y: 57, width: page.viewportSize()!.width, height: 24 } })).toString("base64");
    return page.evaluate(async (data) => {
      const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
      const canvas = new OffscreenCanvas(image.width, image.height);
      const context = canvas.getContext("2d")!;
      context.drawImage(image, 0, 0);
      const dots = context.getImageData(0, 0, image.width, image.height).data;
      let count = 0;
      for (let i = 0; i < dots.length; i += 4) if (dots[i]! + dots[i + 1]! + dots[i + 2]! < 90) count++;
      return count / (dots.length / 4);
    }, picture);
  };
  await search.click();
  for (const letter of ["e", "l", "x", "Backspace", "Backspace", "Backspace"]) {
    await page.keyboard.press(letter);
    expect(await dark(), letter).toBeLessThan(0.25);
  }
  await expect(page.locator("html")).toHaveCSS("background-color", "rgb(253, 251, 245)");
});
