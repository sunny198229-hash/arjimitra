import { expect, fill, open, test } from "./app";

test("a form can be filled on slow 3G", async ({ page, context }) => {
  test.setTimeout(90_000);
  const network = await context.newCDPSession(page);
  await network.send("Network.emulateNetworkConditions", { offline: false, latency: 400, downloadThroughput: 50_000, uploadThroughput: 50_000 });
  await open(page, "/");
  await expect(page.locator("[data-sample=bank]")).toBeVisible({ timeout: 40_000 });
  await page.locator("[data-sample=bank]").click();
  await expect(page.locator("[data-progress]")).toBeVisible({ timeout: 30_000 });
  await fill(page, "Ramesh Patil");
  await expect(page.locator("[data-progress]")).toContainText("1 / 10");
});

test.describe("offline", () => {
  test.use({ serviceWorkers: "allow" });
  test("saved work opens without a connection", async ({ page, context }) => {
    await open(page, "/login");
    await page.locator("[data-profile=ramesh]").click();
    await expect(page).toHaveURL(/\/history$/);
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
    await page.reload();
    await expect(page.locator("main li:visible")).toHaveCount(3);
    await page.goto("/form/demo-bank");
    await expect(page.locator("[data-progress]")).toContainText("5 / 10");
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator("[data-progress]")).toContainText("5 / 10");
    await page.goto("/history");
    await expect(page.locator("main li:visible")).toHaveCount(3);
  });
});
