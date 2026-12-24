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
    await week.getByRole("button", { pressed: false }).filter({ hasText: /^[A-Z]/ }).nth(2).click();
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

  test("a sideways swipe moves the week, with the same weekday chosen", async ({ page }) => {
    await page.goto("/day/");
    const title = page.getByRole("heading", { level: 1 });
    await expect(title).toContainText("Today");
    const strip = page.locator(".week");
    const box = (await strip.boundingBox())!;
    const swipe = async (by: number) => {
      await page.mouse.move(box.x + box.width / 2, box.y + 40);
      await page.mouse.wheel(by * box.width * 0.7, 0);
    };
    const chosen = () => strip.locator('.date[aria-pressed="true"]').getAttribute("aria-label");
    const [weekday, date] = (await chosen())!.split(/ (.*)/);
    await swipe(-1);
    await expect(title).toContainText(weekday);
    expect(await chosen()).not.toContain(` ${date}`);
    await swipe(-1);
    await expect(page.getByRole("region", { name: / to / })).toBeVisible();
    await expect.poll(() => strip.evaluate((el) => Math.round(-el.scrollLeft / el.clientWidth))).toBe(2);
    await expect.poll(chosen).toContain(weekday);
    await swipe(1);
    await expect.poll(() => strip.evaluate((el) => Math.round(-el.scrollLeft / el.clientWidth))).toBe(1);
    await expect(title).toContainText(weekday);
    await swipe(1);
    await expect(title).toContainText("Today");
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
