import { defineConfig, devices } from "@playwright/test";

// Smoke tests run signed out against the static export (`npm run build`
// first), so every page renders the in-memory demo data. CI builds it with a
// placeholder Supabase URL, so the app behaves as in production while the
// guard fixture blocks any request that tries to reach it.
const PORT = 4391;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? [["list"], ["github"]] : "list",
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "phone", use: { ...devices["Pixel 7"], viewport: { width: 375, height: 812 } } },
  ],
  webServer: {
    command: "node e2e/serve.mjs",
    url: `http://127.0.0.1:${PORT}/log/`,
    env: { PORT: String(PORT) },
    reuseExistingServer: !process.env.CI,
  },
});
