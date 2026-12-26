import { expect, test } from "./fixtures";

for (const address of ["/", "/log/"])
  test(`${address} opens Day`, async ({ page }) => {
    await page.goto(address);
    await expect(page.getByRole("heading", { name: "Stool" })).toBeVisible();
  });

test.describe("without a connection", () => {
  // Whatever the page still asks for can't arrive.
  test.use({ expectedProblems: /ERR_INTERNET_DISCONNECTED|ERR_FAILED/ });

  test("it opens after one visit", { tag: "@computer" }, async ({ page, context }) => {
    await page.goto("/");
    // The visit is over once the records are there and the page is kept.
    await expect(page.getByRole("button", { name: "Add stool type 4" })).toBeVisible();
    await page.evaluate(() => navigator.serviceWorker.ready);
    await context.setOffline(true);
    await page.goto("/day/");
    await page.getByRole("button", { name: "Add stool type 4" }).click();
    await expect(page.getByRole("dialog", { name: "Stool" })).toBeVisible();
  });
});

test.describe("an address that doesn't exist", () => {
  test.use({ expectedProblems: /^(HTTP 404: .*\/no-such-page\/|console: Failed to load resource: .* 404)/ });

  test("says so and leads back to Day", async ({ page }) => {
    const answer = await page.goto("/no-such-page/");
    expect(answer?.status()).toBe(404);
    await page.getByRole("link", { name: "Back to Lauva" }).click();
    await expect(page.getByRole("heading", { name: "Stool" })).toBeVisible();
  });
});

test.describe("a crash", () => {
  test.use({ expectedProblems: /^(uncaught|console): / });

  test("says so and opens again once it can", async ({ page }) => {
    await page.goto("/demo/");
    await page.getByRole("button", { name: "Add stool type 4" }).click();
    await expect.poll(() => page.evaluate(() => localStorage.getItem("lauva-day-trial"))).not.toBeNull();
    // A stool that Day can't draw.
    await page.evaluate(() => {
      const kept = JSON.parse(localStorage.getItem("lauva-day-trial") ?? "{}");
      localStorage.setItem("before", JSON.stringify(kept));
      for (const [table, row] of kept.rows) if (table === "stool_logs") row.bristol_scores = null;
      localStorage.setItem("lauva-day-trial", JSON.stringify(kept));
    });
    await page.reload();
    await expect(page.getByRole("heading", { name: "Something went wrong" })).toBeVisible();
    await page.evaluate(() => {
      localStorage.setItem("lauva-day-trial", localStorage.getItem("before")!);
      indexedDB.deleteDatabase("lauva-day-trial");
    });
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(page.getByRole("heading", { name: "Stool" })).toBeVisible();
  });
});
