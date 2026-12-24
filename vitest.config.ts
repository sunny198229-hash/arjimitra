import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const path = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@": path("./src"),
      // "server-only" throws outside Next.js; tests run server code directly.
      "server-only": path("./node_modules/server-only/empty.js"),
    },
  },
  test: { include: ["tests/**/*.test.ts"] },
});
