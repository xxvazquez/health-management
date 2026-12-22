import { LOG_TITLE, expect, isPhone, open, test } from "./fixtures";

test("a Log timeline entry opens its detail sheet", async ({ page }) => {
  await open(page, "/log/?tab=timeline", isPhone() ? "Timeline" : LOG_TITLE);
  // Today's lunch is a fixed demo meal (DEMO_TODAY_LUNCH in src/lib/demoData.ts).
  await page.getByRole("button", { name: /Lunch\s*3 foods/ }).click();

  const sheet = page.getByRole("dialog");
  await expect(sheet).toContainText("Lunch");
  for (const food of ["Chicken", "Rice", "Broccoli"]) await expect(sheet).toContainText(food);

  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
});

test("a signed-out tap to log opens the sign-in sheet", async ({ page }) => {
  await open(page, "/log/?tab=habit", isPhone() ? "Habits" : LOG_TITLE);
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
  // The bubble itself: on desktop the list row beside it shows the same text.
  await expect(page.locator('[id^="note-msg-"]').getByText("Can you swing by the pharmacy")).toBeVisible();

  // A phone swaps the list for the conversation; desktop keeps both, with no Back.
  if (isPhone()) await page.getByRole("button", { name: "‹ Back" }).click();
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
  // A booked time shows beside the date (the demo Dentist visit is at 10:30).
  await expect(main.getByRole("button", { name: /Dentist in/ })).toContainText("10:30");
  await expect(main.getByText("Last blood test", { exact: true })).toBeVisible();
  // The last test lists its out-of-range results first, then the rest behind "Show N more".
  const blood = main.locator("section").filter({ has: page.getByText("Last blood test", { exact: true }) });
  const showMore = blood.getByRole("button", { name: /^Show \d+ more$/ });
  if (await showMore.count()) await showMore.click();
  const flags = (await blood.locator("button.grid-cols-subgrid > span:last-child").allInnerTexts()).map((f) => f.trim() !== "");
  expect(flags.length).toBeGreaterThan(0);
  expect(flags).toEqual([...flags].sort((a, b) => Number(b) - Number(a)));

  await main.getByRole("button", { name: /^All results/ }).click();
  await expect(page.locator("h1").filter({ visible: true })).toHaveText("Results", { useInnerText: true });
  // Every marker row says when its value was measured.
  const markerRows = main.locator("button.grid-cols-subgrid").filter({ has: page.locator("span.font-medium") });
  expect(await markerRows.count()).toBeGreaterThan(0);
  for (const text of await markerRows.allInnerTexts()) expect(text).toMatch(/\d{1,2} [A-Z][a-z]{2}|[A-Z][a-z]{2} \d{1,2}/);
  await page.getByRole("button", { name: "Health", exact: true }).click();
  await expect(page.locator("h1").filter({ visible: true })).toHaveText("Health", { useInnerText: true });
});

test("Health counts appointment days by the calendar after midnight", async ({ page }) => {
  // At 01:00 the log day is still yesterday; an appointment is 9 calendar days
  // out (demoDoctors.ts) and yesterday can't be booked.
  const now = new Date();
  await page.clock.install({ time: new Date(now.getFullYear(), now.getMonth(), now.getDate(), 1, 0) });
  await open(page, "/medical/", "Health");
  const main = page.locator("main");
  await expect(main.getByRole("button", { name: /Dentist in 9 days/ })).toBeVisible();
  await main.getByRole("button", { name: "Add", exact: true }).first().click();
  await page.getByText("Upcoming appointment", { exact: true }).first().click();
  await page.getByRole("button", { name: "Date", exact: true }).click();
  const pad = (n: number) => String(n).padStart(2, "0");
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const iso = `${yesterday.getFullYear()}-${pad(yesterday.getMonth() + 1)}-${pad(yesterday.getDate())}`;
  const day = page.locator(`[data-date="${iso}"]`);
  if (await day.count()) await expect(day).toBeDisabled();
});

test("a picker opened inside a form sheet shows in full, with Done reachable", async ({ page }) => {
  await open(page, "/medical/", "Health");
  await page.locator("main").getByRole("button", { name: "Add", exact: true }).first().click();
  await page.getByText("Upcoming appointment", { exact: true }).first().click();
  for (const name of ["Date", "Time"]) {
    await page.getByRole("button", { name, exact: true }).click();
    const picker = page.getByRole("dialog").last();
    const box = (await picker.boundingBox())!;
    const view = page.viewportSize()!;
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(view.height);
    // Picks a day or a time and closes; a clipped picker would fail this click.
    if (name === "Date") await picker.getByRole("button", { name: "Next month" }).click();
    else await picker.getByRole("button", { name: "Done" }).click();
    if (name === "Date") await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "Next month" })).toHaveCount(0);
  }
  // Done on an empty time keeps the 12:00 its wheels show.
  await expect(page.getByRole("button", { name: "Time", exact: true })).toContainText("12:00");
});

test("a form sheet asks before discarding a flipped switch, and not when untouched", async ({ page }) => {
  await open(page, "/medical/", "Health");
  const main = page.locator("main");
  await main.getByRole("button", { name: /^All visits/ }).click();
  await main.getByRole("button", { name: /Sharp pain, upper-left molar/ }).first().click();
  const edit = page.getByRole("button", { name: "Edit", exact: true }).first();
  const sheet = page.locator("form.sheet-panel");
  await edit.click();
  await sheet.getByRole("button", { name: "Cancel" }).click();
  await expect(sheet).toHaveCount(0);
  await expect(page.getByText("Discard changes?")).toHaveCount(0);
  await edit.click();
  await sheet.getByRole("switch", { name: "Discussed" }).click();
  await sheet.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByText("Discard changes?")).toBeVisible();
  await page.getByRole("button", { name: "Keep Editing" }).click();
  await expect(sheet.getByRole("switch", { name: "Discussed" })).toHaveAttribute("aria-checked", "true");
  await sheet.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: "Discard" }).click();
  await expect(sheet).toHaveCount(0);
  await expect(main).not.toContainText("discussed");
});

test("a To raise note can be ticked as discussed, undone, and stays in the care log", async ({ page }) => {
  await open(page, "/medical/", "Health");
  const main = page.locator("main");
  const tick = main.getByRole("button", { name: 'Mark "Sharp pain, upper-left molar" discussed' });
  // A second tap inside the undo window keeps it.
  await tick.click();
  await main.getByRole("button", { name: 'Mark "Sharp pain, upper-left molar" not discussed' }).click();
  await page.waitForTimeout(1800);
  await expect(main.getByText("Sharp pain, upper-left molar")).toBeVisible();
  // Left ticked, it leaves the visit.
  await tick.click();
  await expect(main.getByText("Sharp pain, upper-left molar")).toBeHidden({ timeout: 4000 });
  // Reopened from Visits, it's still there and says it was discussed.
  await main.getByRole("button", { name: /^All visits/ }).click();
  const row = page.locator("main").getByRole("button", { name: /Sharp pain, upper-left molar/ }).first();
  await expect(row).toContainText("discussed");
});

test("Health overview rows open what they show", async ({ page }) => {
  await open(page, "/medical/", "Health");
  const main = page.locator("main");
  const comingUp = main.locator("section").filter({ has: page.getByRole("heading", { name: "Coming up" }) });

  // The visit's date header spans its card, so "in N days" sits at the right edge.
  const header = comingUp.locator(".grouped-card").first();
  const trigger = header.getByRole("button").first();
  const [card, button] = [await header.boundingBox(), await trigger.boundingBox()];
  expect(button!.width).toBeGreaterThanOrEqual(card!.width - 2);

  // Sections read in the order they're shown.
  const tops = await main.locator("section, ul.grouped-card").evaluateAll((els) =>
    els.filter((el) => !el.closest("section") || el.tagName === "SECTION").map((el) => el.getBoundingClientRect().top),
  );
  if (isPhone()) expect(tops).toEqual([...tops].sort((a, b) => a - b));

  // Out-of-range results share one column grid: every range bar starts and ends at the same x.
  const blood = main.locator("section").filter({ has: page.getByRole("heading", { name: "Last blood test" }) });
  const bars = await blood.locator("button > span[aria-hidden='true']").evaluateAll((els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect();
      return `${Math.round(r.left)}-${Math.round(r.width)}`;
    }),
  );
  expect(bars.length).toBeGreaterThan(1);
  expect(new Set(bars).size).toBe(1);

  // An out-of-range result opens that marker's own screen.
  await main.getByRole("button", { name: /^CRP/ }).click();
  await expect(main.getByText("Readings", { exact: true })).toBeVisible();
  await page.goto("/medical/");

  // A recent visit opens its own sheet.
  await main.getByRole("button", { name: /^Dentist\s*Molar pain/ }).click();
  await expect(page.getByRole("dialog")).toContainText("Molar pain, upper left");
});

test("an upcoming appointment booked from Health shows under Coming up", async ({ page }) => {
  await open(page, "/medical/", "Health");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByRole("menuitem", { name: "Upcoming appointment" }).click();

  const sheet = page.getByRole("dialog", { name: "Upcoming appointment" });
  const add = sheet.getByRole("button", { name: "Add", exact: true });
  await expect(add).toBeDisabled();
  await sheet.getByText("None", { exact: true }).click();
  await page.getByRole("button", { name: "Today", exact: true }).click();
  await add.click();
  await expect(sheet).toBeHidden();

  const comingUp = page.locator("main section").filter({ has: page.getByRole("heading", { name: "Coming up" }) });
  await expect(comingUp).toContainText("Allergist");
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
