import { expect, test } from "./fixtures";

// Day runs on invented records and an imitated database, both in the browser.
test.describe("day", () => {
  test("a stool is saved by the first tap and still there after a reload, also offline", async ({ page, context }) => {
    await page.goto("/day/");
    const today = page.getByRole("region", { name: "This week" }).getByRole("button", { name: /^Type 7 at/ });
    await expect(today).toHaveCount(0);
    await context.setOffline(true);
    await page.getByRole("button", { name: "Add stool type 7" }).click();
    const sheet = page.getByRole("dialog", { name: "Stool" });
    await sheet.getByRole("button", { name: "Mucus" }).click();
    await sheet.getByRole("button", { name: "Done" }).click();
    await expect(sheet).toHaveCount(0);
    await expect(page.getByText(/not sent yet/)).toBeVisible();
    await context.setOffline(false);
    await expect(page.getByText(/not sent yet/)).toHaveCount(0);
    await page.reload();
    await today.click();
    await expect(sheet.getByRole("button", { name: "Mucus" })).toHaveAttribute("aria-pressed", "true");
  });

  test("Back closes what is open and stays on Day", async ({ page }) => {
    await page.goto("/help/");
    await page.goto("/day/");
    await page.getByRole("button", { name: "Calendar", exact: true }).click();
    const sheet = page.getByRole("dialog");
    await expect(sheet).toBeVisible();
    await page.goBack();
    await expect(sheet).toHaveCount(0);
    await expect(page).toHaveURL(/\/day\/$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/help\/$/);
  });

  test("an earlier day saves once the wheels hold a time", async ({ page }) => {
    await page.goto("/day/");
    const week = page.getByRole("region", { name: "This week" });
    await week.locator("div").nth(2).getByRole("button").first().click();
    await page.getByRole("button", { name: "Add stool type 6" }).click();
    const sheet = page.getByRole("dialog");
    await expect(sheet.getByRole("button", { name: "Done" })).toBeDisabled();
    for (const name of ["Hours", "Minutes"]) {
      const wheel = sheet.getByRole("spinbutton", { name });
      await wheel.focus();
      await wheel.press("PageDown");
      await expect(wheel).toHaveAttribute("aria-valuenow", "9");
    }
    await sheet.getByRole("button", { name: "Done" }).click();
    await expect(week.getByRole("button", { name: "Type 6 at 09:09" })).toBeVisible();
  });

  test("fits the width, with every control big enough to tap", async ({ page }) => {
    await page.goto("/day/");
    await page.getByRole("button", { name: "Add stool type 4" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    const small = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>(".day dialog button")]
        .filter((button) => {
          const extra = parseFloat(getComputedStyle(button, "::after").top) || 0;
          return button.offsetHeight - 2 * extra < 43.5;
        })
        .map((button) => button.textContent),
    );
    expect(small).toEqual([]);
  });
});
