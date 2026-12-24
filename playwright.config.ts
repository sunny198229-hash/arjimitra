import { defineConfig } from "@playwright/test";

const PORT = 3100;

/** Runs against the production build. Sarvam is never called: see tests/e2e/app.ts. */
export default defineConfig({
  testDir: "tests/e2e",
  workers: 3,
  fullyParallel: true,
  retries: 0,
  timeout: 30_000,
  expect: { timeout: 8_000 },
  reporter: [["line"]],
  use: { baseURL: `http://localhost:${PORT}`, channel: "chrome", actionTimeout: 8_000, serviceWorkers: "block", locale: "en-IN", timezoneId: "Asia/Kolkata" },
  projects: [
    { name: "phone", use: { viewport: { width: 360, height: 800 } }, testIgnore: "desktop.spec.ts" },
    { name: "desktop", use: { viewport: { width: 1440, height: 900 } }, testMatch: "desktop.spec.ts" },
  ],
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}/manifest.json`,
    reuseExistingServer: false,
    // Not a real key, so that nothing here can ever use credit.
    env: { SARVAM_API_KEY: "tests-never-call-sarvam" },
  },
});
