import { expect, isPhone, open, test } from "./fixtures";

test("a Log timeline entry opens its detail sheet", async ({ page }) => {
  await open(page, "/log/", "Log");
  // Today's lunch is a fixed demo meal (DEMO_TODAY_LUNCH in src/lib/demoData.ts).
  await page.getByRole("button", { name: /Lunch\s*3 foods/ }).click();

  const sheet = page.getByRole("dialog");
  await expect(sheet).toContainText("Lunch");
  for (const food of ["Chicken", "Rice", "Broccoli"]) await expect(sheet).toContainText(food);

  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
});

test("a signed-out tap to log opens the sign-in sheet", async ({ page }) => {
  await open(page, "/log/?tab=habit", isPhone() ? "Habits" : "Log");
  await page.getByRole("button", { name: "Physiotherapy" }).click();

  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("textbox", { name: "Email" })).toBeVisible();
  await expect(sheet.getByRole("textbox", { name: "Password" })).toBeVisible();
  await expect(sheet.getByRole("button", { name: "Sign in" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Physiotherapy" })).toHaveAttribute("aria-pressed", "false");
});

test("a Messages conversation opens with its reply bar", async ({ page }) => {
  await open(page, "/notes/", "Messages");
  await page.getByText("Can you swing by the pharmacy").click();

  await expect(page.getByRole("textbox", { name: "Reply" })).toBeVisible();
  await expect(page.locator("main").getByText("Can you swing by the pharmacy")).toBeVisible();

  await page.getByRole("button", { name: "‹ Back" }).click();
  await expect(page.getByRole("heading", { name: "Messages" })).toBeVisible();
});

test("a doctor's visit summary opens from Health", async ({ page }) => {
  await open(page, "/medical/#doctors", "Doctors");
  if (isPhone()) await page.getByRole("button", { name: /^Dr Kowalska/ }).click();
  await page.getByRole("link", { name: /Visit summary/ }).click();

  await expect(page).toHaveURL(/\/medical\/summary\/\?doctor=/);
  await expect(page.locator("main")).toContainText("Dr Kowalska");
  await expect(page.locator("main")).toContainText("Molar pain");
});

test("Health opens on the overview and drills into Results and back", async ({ page }) => {
  await open(page, "/medical/", "Health");
  // The demo books a Dentist visit 9 days out (demoDoctors.ts), so it leads Coming up.
  const main = page.locator("main");
  await expect(main.getByText("Coming up", { exact: true })).toBeVisible();
  await expect(main.getByText("Dentist", { exact: true }).first()).toBeVisible();
  await expect(main.getByRole("link", { name: "Prepare for this visit" })).toBeVisible();
  await expect(main.getByText("Last blood test", { exact: true })).toBeVisible();

  await main.getByRole("button", { name: /^All results/ }).click();
  await expect(page.locator("h1").filter({ visible: true })).toHaveText("Results", { useInnerText: true });
  await page.getByRole("button", { name: "Health", exact: true }).click();
  await expect(page.locator("h1").filter({ visible: true })).toHaveText("Health", { useInnerText: true });
});

test("a new reminder sheet guards its required field and unsaved text", async ({ page }) => {
  await open(page, "/agenda/", "Agenda");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByRole("menuitem", { name: "My reminder" }).click();

  const sheet = page.getByRole("dialog");
  const add = sheet.getByRole("button", { name: "Add", exact: true });
  await expect(add).toBeDisabled();

  await sheet.getByRole("textbox").first().fill("QA smoke reminder");
  await expect(add).toBeEnabled();

  await sheet.getByRole("button", { name: "Cancel" }).click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm).toContainText("Discard changes?");
  await confirm.getByRole("button", { name: "Discard" }).click();
  await expect(sheet).toBeHidden();
  await expect(page.getByText("QA smoke reminder")).toHaveCount(0);
});
