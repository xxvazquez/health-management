import { LOG_TITLE, expect, open, test } from "./fixtures";

// Each page with a line only the demo data renders, so a pass means the
// data loaded and the page drew it, not just that the shell came up.
const PAGES: { path: string; title: string | RegExp; shows: string | RegExp }[] = [
  // Today's lunch is a fixed demo meal (DEMO_TODAY_LUNCH in src/lib/demoData.ts).
  { path: "/log/", title: LOG_TITLE, shows: "Check-in" },
  { path: "/log/?tab=timeline", title: /^(Timeline|\w+ \d+ \w+)$/, shows: /Lunch\s*3 foods/ },
  { path: "/agenda/", title: "Agenda", shows: "Book the CT scan" },
  { path: "/analytics/", title: "Trends", shows: "Last 30 days" },
  { path: "/medical/", title: "Health", shows: "Sharp pain, upper-left molar" },
  { path: "/personal/", title: "Notes", shows: "Small things that went right" },
  { path: "/notes/", title: "Messages", shows: "Can you swing by the pharmacy" },
  // On a phone the section list; on desktop the first section (Food), titled "Settings › Food".
  { path: "/manage/", title: /^Settings\b/, shows: /Food targets|Dairy Alt/ },
  { path: "/manage/nutrition-evidence/", title: "Nutrition evidence", shows: "Leafy greens" },
  { path: "/help/", title: "Help", shows: "The day starts at 3 AM" },
  { path: "/my-drive/", title: "Google Drive", shows: "isn't set up for this deployment" },
  { path: "/reset/", title: "Reset password", shows: "This reset link is invalid or has expired" },
];

for (const { path, title, shows } of PAGES) {
  test(`${path} renders its content`, async ({ page }) => {
    await open(page, path, title);
    await expect(page.locator("main").getByText(shows).first()).toBeVisible();

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, "horizontal page scroll").toBeLessThanOrEqual(0);
  });
}

const REDIRECTS: [from: string, to: string, title: string | RegExp][] = [
  ["/", "/log/", LOG_TITLE],
  ["/doctors/", "/medical/", "Health"],
  ["/home/", "/personal/", "Notes"],
  ["/overview/", "/agenda/", "Agenda"],
];

for (const [from, to, title] of REDIRECTS) {
  test(`${from} redirects to ${to}`, async ({ page }) => {
    await open(page, from, title);
    expect(new URL(page.url()).pathname).toBe(to);
  });
}

test.describe("unknown route", () => {
  // The missing page itself answers 404, which Chrome also logs.
  test.use({ expectedProblems: /^(HTTP 404: .*\/no-such-page\/|console: Failed to load resource: .* 404)/ });

  test("shows the 404 page with a way back", async ({ page }) => {
    const response = await page.goto("/no-such-page/");
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "Nothing tracked here" })).toBeVisible();

    await page.locator("main").getByRole("link", { name: /Log/ }).first().click();
    await expect(page).toHaveURL(/\/log\/$/);
  });
});
