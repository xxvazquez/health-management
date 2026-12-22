import { LOG_TITLE, expect, isPhone, open, pageTitle, test } from "./fixtures";

const SECTIONS: [label: string, path: string, title: string | RegExp][] = [
  ["Agenda", "/agenda/", "Agenda"],
  ["Trends", "/analytics/", "Trends"],
  ["Health", "/medical/", "Health"],
  ["Notes", "/personal/", "Notes"],
  ["Log", "/log/", LOG_TITLE],
];

test("primary navigation reaches every section", async ({ page }) => {
  await open(page, "/log/", LOG_TITLE);
  // Phones use the bottom tab bar; desktop the sidebar.
  const nav = isPhone() ? page.getByRole("navigation", { name: "Primary" }) : page.getByRole("complementary").getByRole("navigation");

  for (const [label, path, title] of SECTIONS) {
    await nav.getByRole("link", { name: label, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await expect(pageTitle(page)).toHaveText(title, { useInnerText: true });
  }
});

test("desktop Log opens and closes a section in place", async ({ page }) => {
  test.skip(isPhone(), "phones drill down instead");
  await open(page, "/log/", LOG_TITLE);
  const habits = page.locator("main").getByRole("button", { name: /^Habits/ });
  await habits.click();
  await expect(page.getByRole("button", { name: "Physiotherapy" })).toBeVisible();
  await expect(page.getByRole("group", { name: "Mood" })).toBeVisible();
  await habits.click();
  await expect(page.getByRole("button", { name: "Physiotherapy" })).toBeHidden();
  await expect(page).toHaveURL(/\/log\/$/);
});

test("phone Log drills into a section and back", async ({ page }) => {
  test.skip(!isPhone(), "desktop switches in place");
  await open(page, "/log/", LOG_TITLE);
  const habitsRow = page.locator("main").getByRole("button", { name: /^Habits/ });
  const openHabits = async () => {
    await habitsRow.click();
    await expect(pageTitle(page)).toHaveText("Habits", { useInnerText: true });
    await expect(page).toHaveURL(/\?tab=habit/);
    await expect(page.getByRole("button", { name: "Physiotherapy" })).toBeVisible();
  };
  const expectSummary = async () => {
    await expect(pageTitle(page)).toHaveText(LOG_TITLE, { useInnerText: true });
    await expect(habitsRow).toBeVisible();
  };

  // Back three ways: the ‹ Log button, the browser, and re-tapping the tab.
  await openHabits();
  await page.locator("main").getByRole("button", { name: "Log", exact: true }).click();
  await expectSummary();

  await openHabits();
  await page.goBack();
  await expectSummary();

  await openHabits();
  await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Log", exact: true }).click();
  await expectSummary();
});
