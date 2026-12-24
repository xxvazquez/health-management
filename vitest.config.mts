import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

// Tests run without a browser, on a faked IndexedDB. One that needs a page
// says so in its first line: // @vitest-environment jsdom
export default defineConfig({
  test: {
    environment: "node",
    testTimeout: 20_000,
    include: ["src/**/*.test.{ts,tsx}"],
    setupFiles: ["fake-indexeddb/auto", "./vitest.setup.ts"],
  },
  resolve: {
    alias: {
      // Mirrors tsconfig.json's "@/*" -> "./src/*" path mapping.
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
});
