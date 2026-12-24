import type { Page } from "@playwright/test";
import { demoSessions } from "../../src/lib/demo-profiles";
import type { PaperData } from "../../src/lib/storage/session-store";
import { SAMPLE_NOTICES } from "../../src/lib/samples";
import { expect, fill, fits, open, test, yes } from "./app";

const text = (id: string, label: string, kind = "text", more: object = {}) => ({ id, label, own: { "en-IN": label }, kind, ...more });
const read = (title: string, office: string, fields: object[]) => ({ title, office, fields, attachments: ["Copy of one proof of address"], byHand: [], lines: [title, office] });

/** What reading each form gives. The files themselves are real, and go through the real upload. */
const FORMS = {
  "01_bank_savings_account_form.pdf": read("Savings Account Opening Form", "Sundarpur Gramin Sahakari Bank", [text("f1", "Full Name"), text("f2", "PIN Code", "pin"), text("f3", "Email", "email", { optional: true })]),
  "06_ration_card_modification_form.jpg": read("Ration Card Update Form", "Food and Civil Supplies Office, Sundarpur", [
    text("f1", "Name of Head of Family"),
    text("f2", "PIN Code", "pin"),
    text("f3", "Type of Change", "choice", { options: [{ value: "Add a member" }, { value: "Change address" }] }),
  ]),
};

type Sent = { type: string; size: number; exif: boolean };

/** Notes what really leaves the browser. */
async function watchUpload(page: Page) {
  await page.addInitScript(() => {
    const real = window.fetch;
    window.fetch = async (input, init) => {
      const body = init?.body;
      const file = body instanceof FormData ? [...body.values()].find((value) => value instanceof Blob) : body instanceof Blob ? body : null;
      if (file && String(input).includes("/api/paper/read")) {
        const bytes = new TextDecoder("latin1").decode(await file.arrayBuffer());
        (window as unknown as { sent: Sent }).sent = { type: file.type, size: file.size, exif: bytes.includes("Exif") };
      }
      return real(input, init);
    };
  });
  return () => page.evaluate(() => (window as unknown as { sent: Sent }).sent);
}

for (const [file, form] of Object.entries(FORMS)) {
  test(`${file} is uploaded, filled by talking, and saved as a PDF`, async ({ page }) => {
    const sent = await watchUpload(page);
    await page.route("**/api/form/read", (route) => route.fulfill({ json: form }));
    await open(page, "/form");
    await page.locator('input[type="file"]').setInputFiles(`demo-uploads/${file}`);
    await page.getByRole("button", { name: "Start filling" }).click();
    await expect(page.locator("[data-question=f1]")).toBeVisible({ timeout: 15_000 });
    const upload = await sent();
    expect(upload.type).toBe(file.endsWith(".pdf") ? "application/pdf" : "image/jpeg");
    expect(upload.size).toBeGreaterThan(10_000);
    // What the phone wrote into the photo never leaves it.
    expect(upload.exif).toBe(false);

    await fill(page, "Ramesh Patil");
    await expect(page.locator("[data-field=f1]")).toContainText("Ramesh Patil");
    await expect(page.locator("[data-field=f1]")).toHaveClass(/field-flash/);
    await fill(page, "411038");
    if (file.startsWith("06")) {
      await page.getByRole("button", { name: "Change address", exact: true }).click();
      await yes(page);
    } else await page.getByRole("button", { name: "Skip", exact: true }).click();
    await expect(page.locator("[data-progress]")).toHaveAttribute("data-progress", "complete");
    // Each PDF starts a browser of its own, which takes a while when many tests run at once.
    const pdf = page.waitForEvent("download", { timeout: 30_000 });
    await page.locator("[data-export=pdf]").click();
    expect((await pdf).suggestedFilename()).toBe("arjimitra-form.pdf");
    await fits(page);
  });
}

const saved = [...demoSessions("ramesh", 0), ...demoSessions("sunita", 0)];
for (const [file, id, sample] of [
  ["07_municipal_water_bill_notice.jpg", "demo-water", "water-bill"],
  ["08_fake_disconnection_scam_notice.jpg", "demo-scam", "scam-electricity"],
] as const) {
  test(`${file} is uploaded and explained with the paper's own words`, async ({ page }) => {
    const { explanation, lines, partial } = saved.find((s) => s.id === id)!.data as PaperData;
    const sent = await watchUpload(page);
    await page.route("**/api/paper/explain", (route) => route.fulfill({ json: { explanation, lines, partial } }));
    await open(page, "/understand");
    await page.locator('input[type="file"]').setInputFiles(`demo-uploads/${file}`);
    await expect(page.locator("main img")).toBeVisible();
    // The pictures are clear enough for the photo check.
    await expect(page.locator("main [role=alert] p")).toHaveCount(0);
    await page.getByRole("button", { name: "Explain", exact: false }).first().click();
    await expect(page).toHaveURL(/\/understand\/[0-9a-f-]{36}/, { timeout: 15_000 });
    expect((await sent()).exif).toBe(false);
    const main = page.locator("main");
    if (id === "demo-water") {
      await expect(main).toContainText("Amount of this bill: Rs. 4,200");
      await expect(page.locator("[data-scam]")).toHaveCount(0);
    } else {
      await expect(page.locator("[data-scam]")).toBeVisible();
      await expect(page.locator("[data-scam]")).toContainText(SAMPLE_NOTICES[sample][4]);
    }
    await fits(page);
  });
}

test("a link to a sample form opens it, and Back leaves it", async ({ page }) => {
  await open(page, "/");
  await page.goto("/form?sample=electricity");
  await expect(page).toHaveURL(/\/form\/[0-9a-f-]{36}/);
  await expect(page.locator("[data-progress]")).toContainText("0 / 9");
  await page.goto("/history");
  await expect(page.locator("main li:visible")).toHaveCount(1);
  await page.goto("/form?sample=nothing");
  await expect(page.locator("[data-intake]")).toBeVisible();
});

test("a sample file can be downloaded from the upload card and uploaded again", async ({ page }) => {
  await open(page, "/form");
  const files = page.locator("[data-sample-files]");
  await expect(files.locator("a").first()).toBeHidden();
  await files.locator("summary").click();
  await expect(files.locator("a")).toHaveCount(6);
  await fits(page);
  const download = page.waitForEvent("download");
  await files.locator("a").first().click();
  await page.locator('input[type="file"]').setInputFiles(await (await download).path().then((path) => ({ path }))
    .then(async ({ path }) => ({ name: "form.pdf", mimeType: "application/pdf", buffer: await (await import("node:fs/promises")).readFile(path) })));
  await expect(page.getByRole("button", { name: "Start filling" })).toBeVisible();
  expect((await page.request.get("/demo-uploads/01_bank_savings_account_form.pdf")).status()).toBe(200);
});
