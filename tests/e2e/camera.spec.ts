import { expect, fits, open, test } from "./app";

/** A camera made of a drawing, so that no real one is needed. Counts the tracks that are still on. */
const FAKE_CAMERA = () => {
  const on = new Set<MediaStreamTrack>();
  Object.assign(window, { camerasOn: () => [...on].filter((track) => track.readyState === "live").length });
  navigator.mediaDevices.getUserMedia = async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 1600;
    const paint = canvas.getContext("2d")!;
    const draw = () => {
      paint.fillStyle = "#fff";
      paint.fillRect(0, 0, 1200, 1600);
      paint.fillStyle = "#000";
      paint.font = "48px sans-serif";
      for (let y = 200; y < 1400; y += 80) paint.fillText("Library Membership Form 123", 200, y);
    };
    draw();
    setInterval(draw, 100);
    const stream = canvas.captureStream(10);
    stream.getTracks().forEach((track) => on.add(track));
    return stream;
  };
  navigator.mediaDevices.enumerateDevices = async () => [{ kind: "videoinput" }, { kind: "videoinput" }] as MediaDeviceInfo[];
};
const camerasOn = () => (window as unknown as { camerasOn: () => number }).camerasOn();

for (const path of ["/understand", "/form"]) {
  test(`${path}: a photo can be taken, retaken and used, and the camera turns off`, async ({ page }) => {
    await page.addInitScript(FAKE_CAMERA);
    await open(page, path);
    await page.getByRole("button", { name: "Take a photo" }).click();
    const camera = page.locator("[data-camera]");
    await expect(camera.getByText("Keep the whole paper inside the frame")).toBeVisible();
    await camera.getByRole("button", { name: "Switch Camera" }).click();
    await expect.poll(() => page.evaluate(camerasOn)).toBe(1);
    await fits(page);
    await camera.getByRole("button", { name: "Cancel" }).click();
    await expect(camera).toHaveCount(0);
    expect(await page.evaluate(camerasOn)).toBe(0);

    await page.getByRole("button", { name: "Take a photo" }).click();
    await camera.getByRole("button", { name: "Capture Photo" }).click();
    await expect(camera.getByRole("img")).toBeVisible();
    expect(await page.evaluate(camerasOn)).toBe(0);
    await camera.getByRole("button", { name: "Retake" }).click();
    await camera.getByRole("button", { name: "Capture Photo" }).click();
    await camera.getByRole("button", { name: "Use this photo" }).click();
    await expect(camera).toHaveCount(0);
    await page.getByRole("button", { name: path === "/form" ? "Start filling" : "Explain this paper" }).click();
    await expect(page).toHaveURL(new RegExp(`${path}/[0-9a-f-]{36}`), { timeout: 15_000 });
  });

  test(`${path}: a blocked camera explains itself and offers a file instead`, async ({ page }) => {
    await page.addInitScript(() => {
      navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException("blocked", "NotAllowedError"));
    });
    await open(page, path);
    await page.getByRole("button", { name: "Take a photo" }).click();
    const camera = page.locator("[data-camera]");
    await expect(camera.getByRole("alert")).toContainText("Camera access was blocked or no camera was found.");
    await fits(page);
    await camera.locator("input[type=file]").setInputFiles("samples/electricity-notice.png");
    await expect(camera).toHaveCount(0);
    await expect(page.getByRole("button", { name: path === "/form" ? "Start filling" : "Explain this paper" })).toBeVisible();
  });
}
