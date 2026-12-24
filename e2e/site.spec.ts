import { expect, test } from "./fixtures";

for (const address of ["/", "/log/"])
  test(`${address} opens Day`, async ({ page }) => {
    await page.goto(address);
    await expect(page.getByRole("heading", { name: "Stool" })).toBeVisible();
  });

test.describe("without a connection", () => {
  // Whatever the page still asks for can't arrive.
  test.use({ expectedProblems: /ERR_INTERNET_DISCONNECTED|ERR_FAILED/ });

  test("it opens after one visit", async ({ page, context }) => {
    await page.goto("/");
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
    await page.getByRole("link", { name: "Back to Day" }).click();
    await expect(page.getByRole("heading", { name: "Stool" })).toBeVisible();
  });
});
