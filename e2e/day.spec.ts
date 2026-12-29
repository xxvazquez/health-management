import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";

/** Taps Archive on something, and says yes to the question. */
async function archive(where: Page | Locator, name: string) {
  await where.getByRole("button", { name, exact: true }).click();
  const question = where.getByRole("alertdialog");
  await question.getByRole("button", { name: "Archive", exact: true }).click();
  await expect(question).toHaveCount(0);
}

/** Loads the page again. A sheet that just closed may still be stepping back in the history, which can break off a load. */
const loadAgain = (page: Page) => expect(() => page.reload()).toPass();

/** The phone's Back, once the history stands still. What just closed takes a step back in it too, and the browser makes one of two steps at the same moment. */
async function goBack(page: Page) {
  await page.evaluate(async () => {
    let before;
    do {
      before = history.state?.layer;
      await new Promise((done) => setTimeout(done, 100));
    } while (history.state?.layer !== before);
  });
  await page.goBack();
}

/** Chooses something in the week. Not with `click`: when the page still moves,
 * that forces a scroll, which swipes the strip to another week. */
async function chooseInWeek(what: Locator) {
  await expect(what.page().getByRole("dialog")).toHaveCount(0);
  await what.press("Enter");
}

// Day runs on sample data and an imitated database, both in the browser.
test.describe("day", () => {
  test.describe("offline", () => {
    // Whatever the page asks for meanwhile can't arrive.
    test.use({ expectedProblems: /ERR_(INTERNET_DISCONNECTED|FAILED)/ });
    test("a stool is saved by the first tap and still there after a reload, also offline", { tag: "@computer" }, async ({ page, context }) => {
      await page.goto("/day/");
      const today = page.getByRole("region", { name: "Stool: This week" }).getByRole("button", { name: /^Type 7 at/ });
      await expect(today).toHaveCount(0);
      await context.setOffline(true);
      await page.getByRole("button", { name: "Add stool type 7" }).click();
      const sheet = page.getByRole("dialog", { name: "Stool" });
      await sheet.getByRole("button", { name: "Symptoms" }).click();
      await sheet.getByRole("button", { name: "Mucus" }).click();
      await sheet.getByRole("button", { name: "Done" }).click();
      await expect(sheet).toHaveCount(0);
      await expect(page.getByText(/only on this phone/)).toBeVisible();
      await context.setOffline(false);
      await expect(page.getByText(/only on this phone/)).toHaveCount(0);
      await loadAgain(page);
      await chooseInWeek(today);
      await sheet.getByRole("button", { name: "Edit", exact: true }).click();
      await expect(sheet.getByRole("button", { name: "Mucus" })).toHaveAttribute("aria-pressed", "true");
    });
  });

  test("a workout starts from the last weight and shows in the week", async ({ page }) => {
    await page.goto("/demo/");
    await page.getByRole("button", { name: "Squat", exact: true }).click();
    const sheet = page.getByRole("dialog", { name: "Squat" });
    await expect(sheet.getByLabel("Weight in kg")).toHaveValue("62.5");
    await sheet.getByRole("button", { name: "2.5 kg more", exact: true }).click();
    await sheet.getByRole("button", { name: "Done" }).click();
    await expect(sheet).toHaveCount(0);
    await loadAgain(page);
    await expect(page.getByRole("region", { name: "Workout: This week" }).getByRole("button", { name: "Squat, 65 kg" })).toBeVisible();
  });

  test("Back closes only what is on top, and asks before changes are lost", async ({ page }) => {
    await page.goto("/demo/");
    await page.getByRole("button", { name: "Add stool type 4" }).click();
    const stool = page.getByRole("dialog", { name: "Stool", exact: true });
    await stool.getByRole("button", { name: "Smelly" }).click();
    await stool.getByRole("button", { name: "Cancel" }).click();
    const asked = page.getByRole("alertdialog");
    await expect(asked).toBeVisible();
    await goBack(page);
    await expect(asked).toHaveCount(0);
    await expect(stool).toBeVisible();
    await goBack(page);
    await expect(stool).toHaveCount(0);

    // An answer that closes both leaves nothing behind for Back.
    await page.getByRole("button", { name: "Edit stool" }).click();
    const list = page.getByRole("dialog", { name: "Edit stool" });
    await archive(list, "Archive Symptoms");
    await list.getByRole("button", { name: "Edit Details" }).click();
    await goBack(page);
    await expect(list).toBeVisible();
    await goBack(page);
    await expect(list).toHaveCount(0);

    await page.getByRole("button", { name: "Home", exact: true }).click();
    await page.getByRole("button", { name: "Edit our home" }).click();
    await page.getByRole("button", { name: "Edit Vacuum" }).click();
    const task = page.getByRole("dialog", { name: "Edit task" });
    await task.getByLabel("Name").fill("Vacuum upstairs");
    await goBack(page);
    await expect(asked).toContainText("Discard your changes?");
    await asked.getByRole("button", { name: "Keep editing" }).click();
    await expect(task.getByLabel("Name")).toHaveValue("Vacuum upstairs");
    await page.keyboard.press("Escape");
    await asked.getByRole("button", { name: "Discard" }).click();
    await expect(task).toHaveCount(0);
    await expect(page.getByRole("dialog", { name: "Edit our home" })).toBeVisible();
    await goBack(page);
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("+ opens a sheet for a new exercise, and Back closes only that", { tag: "@computer" }, async ({ page }) => {
    await page.goto("/demo/");
    await page.getByRole("button", { name: "Edit workout" }).click();
    const list = page.getByRole("dialog", { name: "Edit workout" });
    const asked = page.getByRole("dialog", { name: "New exercise" });
    await list.getByRole("button", { name: "Add an exercise" }).click();
    await expect(asked.getByLabel("Name")).toBeFocused();
    await goBack(page);
    await expect(asked).toHaveCount(0);
    await list.getByRole("button", { name: "Add an exercise" }).click();
    await page.keyboard.type("Running");
    await asked.getByRole("combobox", { name: "Unit" }).selectOption("Other…");
    await expect(asked.getByLabel("Your unit")).toBeFocused();
    await page.keyboard.type("km");
    await page.keyboard.press("Enter");
    await expect(asked).toHaveCount(0);
    await expect(list.getByRole("button", { name: "Archive Running" })).toBeVisible();

    // An exercise opens in the same sheet, with its bin.
    await list.getByRole("button", { name: "Edit Running" }).click();
    const opened = page.getByRole("dialog", { name: "Edit exercise" });
    await expect(opened.getByRole("button", { name: "Delete" })).toBeVisible();
    await goBack(page);
    await expect(opened).toHaveCount(0);
    await expect(list).toBeVisible();

    // Why a unit stays fits on one line, in this device's letters and in Android's.
    await list.getByRole("button", { name: "Edit Squat" }).click();
    const why = opened.getByText("You can’t change units: it has records.");
    const lines = () => why.evaluate((text) => text.clientHeight - 2 * parseFloat(getComputedStyle(text).paddingTop)).then((height) => Math.round(height / 11));
    expect(await lines()).toBe(1);
    await page.addStyleTag({ content: ".day { font-family: var(--font-body) !important; }" });
    await page.evaluate(() => document.fonts.ready);
    expect(await lines()).toBe(1);
  });

  test("an earlier day asks once before it records, and the wheels change its time", { tag: "@computer" }, async ({ page }) => {
    await page.goto("/day/");
    const week = page.getByRole("region", { name: "This week", exact: true });
    await chooseInWeek(week.getByRole("button", { pressed: false }).filter({ hasText: /^[A-Z]/ }).nth(2));
    const sixes = page.getByRole("button", { name: /^Type 6 at/ });
    const before = await sixes.count();
    const asked = page.getByRole("alertdialog");
    await page.getByRole("button", { name: "Add stool type 6" }).click();
    await expect(asked).toContainText("That isn’t today");
    await asked.getByRole("button", { name: "Cancel" }).click();
    await expect(asked).toHaveCount(0);
    await expect(sixes).toHaveCount(before);
    await page.getByRole("button", { name: "Add stool type 6" }).click();
    await asked.getByRole("button", { name: "Record" }).click();
    const sheet = page.getByRole("dialog", { name: "Stool" });
    await sheet.getByRole("button", { name: /, \d\d:\d\d$/ }).click();
    for (const name of ["Hours", "Minutes"]) {
      const wheel = sheet.getByRole("spinbutton", { name });
      await wheel.getByText("09", { exact: true }).click();
      await expect(wheel).toHaveAttribute("aria-valuenow", "9");
    }
    await sheet.getByRole("button", { name: "Done" }).click();
    await expect(page.getByRole("button", { name: "Type 6 at 09:09" })).toBeVisible();
    // The next one on that day asks nothing, and neither does opening what is there.
    await page.getByRole("button", { name: "Overhead Press", exact: true }).click();
    await expect(page.getByRole("dialog", { name: "Overhead Press" })).toBeVisible();
    await expect(asked).toHaveCount(0);
  });

  test("a sideways swipe moves the week, with the same weekday chosen", async ({ page }) => {
    await page.goto("/day/");
    const day = page.getByRole("button", { name: /^Calendar, / });
    await expect(day).toHaveText("Today");
    const strip = page.locator(".weekly .week");
    const box = (await strip.boundingBox())!;
    const swipe = async (by: number) => {
      await page.mouse.move(box.x + box.width / 2, box.y + 40);
      await page.mouse.wheel(by * box.width * 0.7, 0);
    };
    const chosen = () => strip.locator('.date[aria-pressed="true"]').getAttribute("aria-label");
    // The last day of the week before shows whole.
    const cut = await strip.evaluate((el) => {
      const { left, right } = el.getBoundingClientRect();
      const shown = [...el.querySelectorAll(".date, .box > span")].map((part) => part.getBoundingClientRect()).filter((part) => part.right > left + 5 && part.left < right - 5);
      return { days: shown.filter((part) => part.height === 45).length, cut: shown.filter((part) => part.left < left || part.right > right).length };
    });
    expect(cut).toEqual({ days: 8, cut: 0 });
    const [weekday, date] = (await chosen())!.split(/ (.*)/);
    await swipe(-1);
    await expect(day).toContainText(weekday.slice(0, 3));
    expect(await chosen()).not.toContain(` ${date}`);
    const before = (await chosen())!.split(/ (.*)/)[1];
    await swipe(-1);
    await expect(page.locator(".weekly").getByRole("region", { name: / to / })).toBeVisible();
    await expect.poll(() => strip.evaluate((el) => Math.round(-el.scrollLeft / el.firstElementChild!.clientWidth))).toBe(2);
    await expect.poll(chosen).toContain(weekday);
    await swipe(1);
    await expect.poll(() => strip.evaluate((el) => Math.round(-el.scrollLeft / el.firstElementChild!.clientWidth))).toBe(1);
    await expect(day).toContainText(weekday.slice(0, 3));
    await swipe(1);
    await expect(day).toHaveText("Today");
    // Only a tap on today opens the calendar, not a swipe that ends there.
    await expect(page.getByRole("dialog")).toHaveCount(0);
    // A tap on it chooses that very day, whichever day was chosen.
    await chooseInWeek(strip.locator(".stretch:not([inert]) .date").first());
    await page.mouse.click(box.x + 15, box.y + 25);
    await expect.poll(chosen).toBe(`${weekday} ${before}`);
  });

  test("the day before the week is whole, with no line at the card's edge", async ({ page }) => {
    await page.goto("/day/");
    const strip = page.locator(".weekly .week");
    await expect(strip.locator(".date").first()).toBeVisible();
    const box = (await strip.boundingBox())!;
    await page.mouse.click(box.x + 15, box.y + 25);
    await expect(page.getByRole("button", { name: /^Calendar, / })).not.toHaveText("Today");
    for (let i = 0; i < 4; i++) {
      await page.getByRole("button", { name: "Add stool type 4" }).click();
      if (i === 0) await page.getByRole("alertdialog").getByRole("button", { name: "Record" }).click();
      await page.getByRole("dialog", { name: "Stool" }).getByRole("button", { name: "Done" }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
    }
    await page.getByRole("button", { name: "Calendar" }).click();
    await page.getByRole("button", { name: "Today", exact: true }).click();
    await expect(page.getByRole("region", { name: "This week", exact: true })).toBeVisible();
    for (const width of [360, 375, 393, 402, 430, 440]) {
      await page.setViewportSize({ width, height: 800 });
      const seen = await page.getByRole("region", { name: "Stool: This week" }).evaluate((el) => {
        const edge = el.getBoundingClientRect();
        const inside = edge.left + el.clientLeft;
        const day = [...el.querySelectorAll(".stretch[inert] > div")].find((one) => one.getBoundingClientRect().right > inside + 5 && one.getBoundingClientRect().left < edge.right)!;
        const boxes = [...day.querySelectorAll(".box > span")].map((one) => one.getBoundingClientRect());
        return {
          stools: boxes.length,
          cut: boxes.filter((one) => one.bottom > edge.bottom || one.left < inside).length,
          lineAtEdge: day.getBoundingClientRect().left > inside - 0.9,
          lineTooShort: parseFloat(getComputedStyle(day.nextElementSibling ?? day, "::before").height) < edge.height - 10,
        };
      });
      expect(seen, `${width}px`).toEqual({ stools: 4, cut: 0, lineAtEdge: false, lineTooShort: false });
    }
  });

  test("fits the width, with every control big enough to tap", { tag: "@computer" }, async ({ page }) => {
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

  test("Edit stool changes what the sheet offers, and records keep their words", async ({ page }) => {
    await page.goto("/day/");
    const stool = page.getByRole("dialog", { name: "Stool" });
    await page.getByRole("button", { name: "Edit stool" }).click();
    const edit = page.getByRole("dialog", { name: "Edit stool" });
    await edit.getByRole("button", { name: "Edit Time on toilet" }).click();
    await archive(page, "Archive 25 minutes");
    await goBack(page);
    await archive(edit, "Archive Paper");
    await expect(edit.getByRole("list", { name: "Archived" })).toHaveText("Paper");
    await edit.getByRole("button", { name: "Move Note" }).focus();
    for (let i = 0; i < 8; i++) await page.keyboard.press("ArrowUp");
    // Back in its own place, also after the others have moved.
    await edit.getByRole("button", { name: "Bring back Paper" }).click();
    await expect(edit.getByRole("list", { name: "Archived" })).toHaveCount(0);
    await expect(edit.locator(".movable li")).toHaveText(["Note", "Symptoms", "Details", "Pellets", "Pieces", "Size", "Colour", "Paper", "Cleaned with", "Time on toilet"]);

    await edit.getByRole("button", { name: "Edit Colour" }).click();
    const colour = page.getByRole("dialog", { name: "Colour" });
    await expect(colour.getByRole("button", { name: /Add|Move|Delete/ })).toHaveCount(0);
    await archive(colour, "Archive Green");
    await goBack(page);

    await edit.getByRole("button", { name: "Edit Paper" }).click();
    const paper = page.getByRole("dialog", { name: "Paper" });
    await paper.getByRole("button", { name: "Add to Paper" }).click();
    await page.keyboard.type("Two sheets");
    await page.keyboard.press("Enter");
    await expect(paper.getByRole("button", { name: "Archive Two sheets" })).toBeVisible();
    await expect(paper.getByRole("button", { name: /^Delete/ })).toHaveCount(0);
    // A tap opens a word. No stool has this one, so its bin is there. Back closes only its sheet.
    await paper.getByRole("button", { name: "Edit Two sheets" }).click();
    const word = page.getByRole("dialog", { name: "Edit choice" });
    await expect(word.getByRole("button", { name: "Delete" })).toBeVisible();
    await word.getByLabel("Name").fill("Clean");
    await word.getByRole("button", { name: "Save" }).click();
    await expect(word.getByRole("alert")).toHaveText("It’s already in the list.");
    await goBack(page);
    // A name that was typed isn't lost without a question.
    await page.getByRole("alertdialog").getByRole("button", { name: "Discard" }).click();
    await expect(word).toHaveCount(0);
    await expect(paper).toBeVisible();
    await archive(paper, "Archive Dirty");
    await archive(paper, "Archive Very dirty");
    await goBack(page);
    await edit.getByRole("button", { name: "Edit Pellets" }).click();
    const pellets = page.getByRole("dialog", { name: "Pellets" });
    await expect(pellets.getByRole("button", { name: /Add|Move/ })).toHaveCount(0);
    await archive(pellets, "Archive 10+ pellets");
    await pellets.getByRole("button", { name: "Done" }).click();

    await page.getByRole("button", { name: "Add stool type 4" }).click();
    await expect(stool.getByRole("heading", { level: 3 }).nth(1)).toHaveText("Note");
    await expect(stool.getByRole("group", { name: "Colour" }).getByRole("button")).toHaveCount(6);
    await expect(stool.getByRole("button", { name: "Green" })).toHaveCount(0);
    await expect(stool.getByRole("group", { name: "Time on toilet" }).getByRole("button")).toHaveText(["5", "10", "15", "20", "30", "30+"]);
    await expect(stool.getByRole("group", { name: "Paper" }).getByRole("button")).toHaveText(["Clean", "Slightly dirty", "Two sheets"]);
    await expect(stool.getByRole("button", { name: "10+ pellets" })).toHaveCount(0);
    await stool.getByRole("button", { name: "Two sheets" }).click();
    await stool.getByRole("button", { name: "Done" }).click();
    await expect(stool).toHaveCount(0);

    // A record that has it still shows a word that was archived since.
    await page.getByRole("button", { name: "Edit stool" }).click();
    await edit.getByRole("button", { name: "Edit Paper" }).click();
    await archive(paper, "Archive Two sheets");
    await expect(paper.getByRole("button", { name: "Bring back Two sheets" })).toBeVisible();
    await expect(paper.getByRole("button", { name: "Delete Two sheets" })).toHaveCount(0);
    await paper.getByRole("button", { name: "Done" }).click();
    await loadAgain(page);
    await chooseInWeek(page.locator(".stretch:not([inert])").getByRole("button", { name: /^Type 4 at/ }).last());
    await stool.getByRole("button", { name: "Edit", exact: true }).click();
    await expect(stool.getByRole("button", { name: "Two sheets" })).toHaveAttribute("aria-pressed", "true");
  });

  test("Settings opens at the top right, and Back closes one thing at a time before it leaves Day", async ({ page }) => {
    await page.goto("/demo/");
    await page.goto("/day/");
    await page.getByRole("button", { name: "Settings" }).click();
    const sheet = page.getByRole("dialog", { name: "Settings" });
    await expect(sheet.getByText("Sample data")).toBeVisible();
    await expect(sheet.getByRole("button", { name: "Sign out" })).toHaveCount(0);
    await sheet.getByRole("button", { name: "Help" }).click();
    await expect(page.getByRole("heading", { name: "Help" })).toBeVisible();
    await expect(page.getByText("The day ends at 3 AM")).toBeVisible();
    await goBack(page);
    await expect(sheet).toBeVisible();
    await goBack(page);
    await expect(sheet).toBeHidden();
    await expect(page).toHaveURL(/\/day\/$/);
    await goBack(page);
    await expect(page).toHaveURL(/\/demo\/$/);
  });

  test("everything keeps the same margin at both sides", async ({ page }) => {
    await page.goto("/day/");
    /** How far the outermost of these stands from the sides of what holds it. */
    const margins = (holder: string, left: string, right: string) =>
      page.locator(holder).last().evaluate((box, [a, b]) => {
        const edge = box.getBoundingClientRect();
        const text = (one: Element) => {
          const range = document.createRange();
          range.selectNodeContents(one);
          return range.getBoundingClientRect();
        };
        const side = (find: string) => [...box.querySelectorAll(find)].map((one) => (one.matches("svg, path, i, .tile") ? one.getBoundingClientRect() : text(one)));
        return { left: [...new Set(side(a).map((one) => Math.round(one.left - edge.left)))], right: [...new Set(side(b).map((one) => Math.round(edge.right - one.right)))] };
      }, [left, right]);
    const same = { left: [16], right: [16] };
    expect(await margins(".top", "h1", ".initial")).toEqual(same);
    expect(await margins(".card", "h2 .fold > svg:first-child", "h2 .fold > svg:last-child")).toEqual(same);
    await page.getByRole("button", { name: "Edit stool" }).click();
    expect(await margins("dialog", ".edit .grip path", ".edit .act:last-child svg")).toEqual(same);
    // Rows and the heading between two lists follow each other without a gap, and are equally tall.
    const stack = await page.locator("dialog").evaluate((box) => {
      const parts = [...box.querySelectorAll(".edit li, section > h3")].map((one) => one.getBoundingClientRect());
      return { gaps: parts.slice(1).map((one, i) => Math.round(one.top - parts[i].bottom)).filter(Boolean), tall: [...new Set([...box.querySelectorAll(".edit .name")].map((one) => Math.round(one.getBoundingClientRect().height)))] };
    });
    expect(stack).toEqual({ gaps: [], tall: [44] });
    const row = await page.locator(".edit li").first().evaluate((one) => {
      const at = (find: string) => one.querySelector(find)!.getBoundingClientRect();
      const [grip, tile, area] = [at(".grip path"), at(".tile"), at(".grip")];
      return { gap: Math.round(tile.left - grip.right), tap: [area.width, area.height].map(Math.round), onTop: document.elementFromPoint(area.right - 1, area.top + area.height / 2)?.closest(".grip") !== null };
    });
    expect(row).toEqual({ gap: 12, tap: [44, 44], onTop: true });
    for (const name of ["Colour", "Size"]) {
      await page.getByRole("button", { name: `Edit ${name}`, exact: true }).click();
      expect(await margins("dialog", name === "Size" ? ".edit .name" : ".edit .tile", ".edit .act:last-child svg"), name).toEqual(same);
      await page.getByRole("button", { name: "Back" }).click();
    }
  });

  test("every header looks the same, on the cards and on the sheets", async ({ page }) => {
    await page.goto("/day/");
    await expect(page.locator(".card").first()).toBeVisible();
    /** Size, weight, height and margins of each header, as they are on screen. */
    const headers = (find: string) =>
      page.locator(find).evaluateAll((all) =>
        all.map((bar) => {
          const title = bar.matches("h2") ? bar : bar.querySelector("h2")!;
          const { fontSize, fontWeight, columnGap } = getComputedStyle(title);
          const [edge, name] = [bar.getBoundingClientRect(), title.getBoundingClientRect()];
          const range = document.createRange();
          range.selectNodeContents(bar);
          const inside = range.getBoundingClientRect();
          return { type: [fontSize, fontWeight, columnGap].join(" "), tall: Math.round(edge.height), left: Math.round(inside.left - edge.left), middle: Math.abs(Math.round((name.left + name.right - edge.left - edge.right) / 2)) };
        }),
      );
    const cards = await headers(".card h2");
    for (const card of cards) expect(card).toEqual({ ...cards[0], left: 16, middle: 0 });

    const sheets: Record<string, Awaited<ReturnType<typeof headers>>[number]> = {};
    const look = async (name: string) => {
      const sheet = page.getByRole("dialog", { name, exact: true });
      await expect(sheet).toBeVisible();
      [sheets[name]] = await headers("dialog > header");
      const done = await sheet.getByRole("button", { name: "Done" }).evaluate((button) => {
        const range = document.createRange();
        range.selectNodeContents(button);
        return Math.round(button.closest("dialog")!.getBoundingClientRect().right - range.getBoundingClientRect().right);
      });
      expect(done, `Done in ${name}`).toBe(16);
    };
    const open = (name: string) => page.getByRole("button", { name: name === "Calendar" ? "Calendar, Today" : name, exact: true }).click();
    const done = async () => {
      await open("Done");
      await expect(page.getByRole("dialog")).toHaveCount(0);
    };
    for (const name of ["Calendar", "Settings", "Edit stool"]) {
      await open(name);
      await look(name);
      if (name === "Edit stool") {
        await open("Edit Details");
        await look("Details");
      }
      await done();
    }
    await open("Add stool type 4");
    await look("Stool");
    for (const [name, { type, tall, middle }] of Object.entries(sheets)) expect({ type, tall, middle }, name).toEqual({ type: cards[0].type, tall: sheets.Calendar.tall, middle: 0 });
  });

  test("the names in the rows keep to the margins and to themselves", async ({ page }) => {
    await page.goto("/day/");
    await page.evaluate(() => document.fonts.load("12px Inter"));
    await page.getByRole("button", { name: "Add stool type 4" }).click();
    const sheet = page.getByRole("dialog", { name: "Stool" });
    await expect(sheet).toBeVisible();
    await sheet.getByRole("button", { name: "Symptoms" }).click();
    for (const width of [360, 375, 393, 402, 430, 440]) {
      await page.setViewportSize({ width, height: 800 });
      const wrong = await sheet.evaluate((box) => {
        const edge = box.getBoundingClientRect();
        // Whether a word of a name stands on more than one line.
        const splits = (name: Element) => {
          const text = name.firstChild!;
          return [...text.textContent!.matchAll(/\S+/g)].some(({ 0: word, index }) => {
            const range = document.createRange();
            range.setStart(text, index);
            range.setEnd(text, index + word.length);
            return new Set([...range.getClientRects()].map((one) => one.top)).size > 1;
          });
        };
        const words = [...box.querySelectorAll(".things button")].flatMap((button) => {
          const text = button.querySelector(".called")?.firstChild;
          if (!text) return [];
          const range = document.createRange();
          range.selectNodeContents(text);
          return [{ word: text.textContent!, at: range.getBoundingClientRect(), split: [...button.querySelectorAll(".called")].some(splits) }];
        });
        return {
          count: words.length > 15,
          outside: words.filter(({ at }) => at.left < edge.left + 15.5 || at.right > edge.right - 15.5).map(({ word }) => word),
          touching: words.filter(({ at }, i) => words[i + 1] && Math.abs(words[i + 1].at.top - at.top) < 2 && words[i + 1].at.left > at.left && words[i + 1].at.left - at.right < 4.5).map(({ word }) => word),
          broken: words.filter(({ split }) => split).map(({ word }) => word),
        };
      });
      expect(wrong, `${width}px`).toEqual({ count: true, outside: [], touching: [], broken: [] });
    }
  });

  test("Symptoms start closed on every new stool, and open on one that has any", async ({ page }) => {
    await page.goto("/day/");
    const sheet = page.getByRole("dialog", { name: "Stool" });
    const symptoms = sheet.getByRole("button", { name: /^Symptoms/ });
    for (const type of [3, 5]) {
      await page.getByRole("button", { name: `Add stool type ${type}` }).click();
      await expect(symptoms).toHaveAttribute("aria-expanded", "false");
      await expect(sheet.getByRole("button", { name: "Mucus" })).toHaveCount(0);
      await symptoms.click();
      await sheet.getByRole("button", { name: "Mucus" }).click();
      await symptoms.click();
      await expect(symptoms).toHaveText("Symptoms");
      await sheet.getByRole("button", { name: "Done" }).click();
      await expect(sheet).toHaveCount(0);
    }
    await chooseInWeek(page.locator(".stretch:not([inert])").getByRole("button", { name: /^Type 5 at/ }).last());
    await sheet.getByRole("button", { name: "Edit", exact: true }).click();
    await expect(sheet.getByRole("button", { name: "Mucus" })).toHaveAttribute("aria-pressed", "true");
  });

  test("a held box can be moved, without choosing it, and one on a scale stays", { tag: "@computer" }, async ({ page }) => {
    await page.goto("/day/");
    await page.getByRole("button", { name: "Add stool type 4" }).click();
    const sheet = page.getByRole("dialog", { name: "Stool" });
    const group = sheet.getByRole("group", { name: "Details" });
    const box = (name: string) => group.getByRole("button", { name, exact: true });
    const names = () => group.locator("[data-word]").allTextContents();
    await box("Smelly").scrollIntoViewIfNeeded();
    const before = await names();
    const middle = async (name: string) => {
      const at = (await box(name).boundingBox())!;
      return [at.x + at.width / 2, at.y + 20] as const;
    };
    const target = await middle(before[2]);
    await page.mouse.move(...(await middle(before[0])));
    await page.mouse.down();
    await expect(group).toHaveClass(/arranging/);
    await expect(sheet.locator(".tiles.arranging").filter({ has: page.getByRole("button", { name: "Brown", exact: true }) })).toHaveCount(0);
    await page.mouse.move(...target, { steps: 8 });
    await page.mouse.up();
    // Beside Done, Cancel would throw the new stool away.
    await expect(sheet.getByRole("button", { name: "Cancel" })).toHaveCount(0);
    const moved = [before[1], before[2], before[0], ...before.slice(3)];
    await expect.poll(names).toEqual(moved);
    await expect(box(before[0])).toHaveAttribute("aria-pressed", "false");

    // The first Done ends the arranging, the second closes.
    await sheet.getByRole("button", { name: "Done" }).click();
    await expect(group).not.toHaveClass(/arranging/);
    await expect(sheet.getByRole("button", { name: "Cancel" })).toBeVisible();
    await box(before[2]).click();
    await expect(box(before[2])).toHaveAttribute("aria-pressed", "true");
    await sheet.getByRole("button", { name: "Done" }).click();
    await loadAgain(page);
    await page.getByRole("button", { name: "Add stool type 4" }).click();
    await expect.poll(names).toEqual(moved);
  });

  test("a box dragged in a section opened later doesn't scroll the page, and Back ends the arranging", async ({ page }) => {
    await page.goto("/day/");
    await page.getByRole("button", { name: "Add stool type 4" }).click();
    const sheet = page.getByRole("dialog", { name: "Stool" });
    await sheet.getByRole("button", { name: "Symptoms" }).click();
    const group = sheet.getByRole("group", { name: "Symptoms" });
    const scrolls = () => group.evaluate((element) => element.dispatchEvent(new Event("touchmove", { bubbles: true, cancelable: true })));
    const at = (await group.getByRole("button", { name: "Bleeding" }).boundingBox())!;
    expect(await scrolls()).toBe(true);
    await page.mouse.move(at.x + 20, at.y + 20);
    await page.mouse.down();
    await expect(group.locator(".held")).toHaveText("Bleeding");
    expect(await scrolls()).toBe(false);
    // Another finger touching the boxes meanwhile changes nothing.
    await group.getByRole("button", { name: "Mucus", exact: true }).dispatchEvent("pointerdown", { button: 0, pointerId: 77, isPrimary: false, bubbles: true });
    await expect(group.locator(".held")).toHaveText("Bleeding");
    await page.mouse.up();
    await expect(group.locator(".held")).toHaveCount(0);
    expect(await scrolls()).toBe(true);
    await goBack(page);
    await expect(group).not.toHaveClass(/arranging/);
    await expect(sheet).toBeVisible();
    await goBack(page);
    await expect(sheet).toHaveCount(0);
  });

  test("a list sorts both ways and back, and a word stops where two lines are full", async ({ page }) => {
    await page.goto("/day/");
    await page.getByRole("button", { name: "Edit stool" }).click();
    await page.getByRole("button", { name: "Edit Details" }).click();
    const list = page.getByRole("dialog", { name: "Details" });
    const names = () => list.locator(".edit .name").allTextContents();
    const before = await names();
    const sorted = [...before].sort((a, b) => a.localeCompare(b));
    await list.getByRole("button", { name: "Sort A–Z" }).click();
    await expect.poll(names).toEqual(sorted);
    await list.getByRole("button", { name: "Sort Z–A" }).click();
    await expect.poll(names).toEqual([...sorted].reverse());
    await list.getByRole("button", { name: "Undo" }).click();
    await expect.poll(names).toEqual(before);
    await expect(list.getByRole("button", { name: "Undo" })).toHaveCount(0);

    await list.getByRole("button", { name: "Add to Details" }).click();
    const asked = page.getByRole("dialog", { name: "New choice" });
    const field = asked.getByLabel("Name");
    // It goes by the room a name takes: many narrow letters fit, few wide ones.
    await page.keyboard.type("illi ".repeat(6));
    await expect(asked.getByRole("alert")).toHaveCount(0);
    await field.fill("");
    const kept = "Wwwwwww";
    await page.keyboard.type(`${kept}${"w".repeat(10)}`);
    // It is never saved cut off.
    await page.keyboard.press("Enter");
    await expect(field).toHaveValue(`${kept}${"w".repeat(10)}`);
    await expect(field).toHaveAttribute("aria-invalid", "true");
    await expect(asked.getByRole("alert")).toHaveText("Too long");
    for (let i = 0; i < 10; i++) await page.keyboard.press("Backspace");
    await expect(asked.getByRole("alert")).toHaveCount(0);
    // One long word stays in its column.
    await page.keyboard.press("Enter");
    await expect(asked).toHaveCount(0);
    await list.getByRole("button", { name: "Done" }).click();
    await page.getByRole("button", { name: "Add stool type 4" }).click();
    const word = page.getByRole("button", { name: kept, exact: true });
    expect(await word.locator(".called").evaluate((name) => name.scrollHeight <= name.clientHeight + 1 && name.scrollWidth <= name.clientWidth)).toBe(true);
  });

  test("the calendar is as high in every month, and Help as high as it was, but Settings after it has no empty space", async ({ page }) => {
    await page.goto("/day/");
    await page.getByRole("button", { name: "Calendar" }).click();
    const month = page.getByRole("combobox", { name: "Month" });
    const heights = new Set<number>();
    for (let index = 0; index < 12; index++) {
      await month.selectOption({ index });
      heights.add(await month.evaluate((menu) => menu.closest("dialog")!.offsetHeight));
    }
    expect(heights.size).toBe(1);
    await page.getByRole("dialog").getByRole("button", { name: "Done" }).click();

    await page.getByRole("button", { name: "Settings" }).click();
    const settings = page.getByRole("dialog");
    const height = () => settings.evaluate((box) => (box as HTMLElement).offsetHeight);
    const own = await height();
    await settings.getByRole("button", { name: "Help" }).click();
    await expect(settings.getByText("Hold a row or a box")).toBeVisible();
    // A section that closes leaves the window where it is.
    const top = async () => (await settings.boundingBox())!.y;
    const before = await top();
    await settings.getByRole("button", { name: "Shortcuts" }).click();
    await expect(settings.getByText("Hold a row or a box")).toBeHidden();
    expect(await top()).toBe(before);
    await settings.getByRole("button", { name: "Back" }).click();
    await expect(settings.getByRole("button", { name: "Help" })).toBeVisible();
    await expect.poll(height).toBe(own);
  });

  test("no word is split when the phone's text is larger", async ({ page }) => {
    await page.goto("/day/");
    await page.addStyleTag({ content: "html:has(.day) { font-size: 22px !important; } .day .called { overflow-wrap: normal !important; }" });
    await page.getByRole("button", { name: "Add stool type 4" }).click();
    await page.getByRole("button", { name: "Symptoms" }).click();
    const split = await page.locator("dialog .called").evaluateAll((boxes) => boxes.filter((box) => box.scrollWidth > box.clientWidth + 2).map((box) => box.textContent));
    expect(split).toEqual([]);
    const spilt = await page.locator(".stretch:not([inert]) .box > span").evaluateAll((boxes) => boxes.filter((box) => box.scrollWidth > box.clientWidth + 1).map((box) => box.textContent));
    expect(spilt).toEqual([]);
  });

  test("the bin at the top left deletes a stool, after asking", async ({ page }) => {
    await page.goto("/day/");
    const old = page.locator(".stretch:not([inert])").getByRole("button", { name: /^Type/ });
    await expect(old).not.toHaveCount(0);
    const count = await old.count();
    await old.first().click();
    const sheet = page.getByRole("dialog", { name: /^Stool/ });
    // It opens to read: only the bin, the pencil and Done can be tapped.
    const bin = sheet.getByRole("button", { name: "Delete" });
    await expect(sheet.getByRole("button")).toHaveCount(3);
    await expect(sheet.getByRole("textbox")).toHaveCount(0);
    const begins = (selector: string) =>
      page.locator("dialog").evaluate((box, one) => box.querySelector(one)!.getBoundingClientRect().left - box.getBoundingClientRect().left, selector);
    await expect(bin).toBeVisible();
    expect(Math.abs((await begins("header svg path")) - 16)).toBeLessThan(1.5);
    const area = (await bin.boundingBox())!;
    expect([area.width, area.height].map(Math.round)).toEqual([36, 44]);
    await bin.click();
    const question = page.getByRole("alertdialog");
    await question.getByRole("button", { name: "Cancel" }).click();
    await expect(sheet).toBeVisible();
    // The bin stays where it is while editing.
    const before = await bin.boundingBox();
    await sheet.getByRole("button", { name: "Edit", exact: true }).click();
    await expect(sheet.getByRole("button", { name: "Type 1" })).toBeVisible();
    expect((await bin.boundingBox())!.x).toBe(before!.x);
    await bin.click();
    await question.getByRole("button", { name: "Delete" }).click();
    await expect(sheet).toHaveCount(0);
    await expect(old).toHaveCount(count - 1);

    // Back in Edit begins at the margin too.
    await page.getByRole("button", { name: "Edit stool" }).click();
    await page.getByRole("button", { name: "Edit Cleaned with" }).click();
    await expect(page.getByRole("dialog", { name: "Cleaned with" })).toBeVisible();
    expect(Math.abs((await begins("header svg path")) - 16)).toBeLessThan(1.5);
    // The longest title stands further from the three icons than they do from each other, on every phone.
    for (const width of [360, 375, 440]) {
      await page.setViewportSize({ width, height: 800 });
      const room = await page.locator("dialog").evaluate((box) => {
        const ends = [...box.querySelectorAll("header svg")].at(-1)!.getBoundingClientRect().right;
        const range = document.createRange();
        range.selectNodeContents(box.querySelector("h2")!);
        return range.getBoundingClientRect().left - ends;
      });
      expect(room, `${width}px`).toBeGreaterThan(16);
    }
  });

  test("every section begins and ends on the same lines", async ({ page }) => {
    await page.goto("/day/");
    await page.getByRole("button", { name: "Add stool type 4" }).click();
    const sheet = page.getByRole("dialog", { name: "Stool" });
    await sheet.getByRole("button", { name: "Symptoms" }).click();
    for (const width of [360, 393, 440]) {
      await page.setViewportSize({ width, height: 800 });
      const { first, last, types, colours, middle } = await sheet.evaluate((box) => {
        const at = (one: Element) => one.getBoundingClientRect();
        const lefts = (selector: string) => [...box.querySelectorAll(selector)].map((one) => Math.round(at(one).left));
        const groups = [...box.querySelectorAll(".tiles")].map((group) => [...group.querySelectorAll(".tile")].map(at));
        const pair = [...box.querySelectorAll(".pair .tile")].map(at);
        return {
          first: [...new Set(groups.filter((_, i) => !box.querySelectorAll(".tiles")[i].matches(".pair section + section *")).map((tiles) => Math.round(tiles[0].left)))],
          last: [...new Set(groups.filter((tiles) => tiles.length >= 5).map((tiles) => Math.round(window.innerWidth - Math.max(...tiles.map((one) => one.right)))))],
          types: lefts(".types button"),
          colours: lefts('[aria-label="Colour"] .tile'),
          middle: pair[3].left - pair[2].right,
        };
      });
      expect({ first, last }, `${width}px`).toEqual({ first: [16], last: [16] });
      expect(colours).toEqual(types);
      expect(middle).toBeLessThan(17);
    }
    // The circles speak for themselves; a screen reader still hears the size.
    await expect(sheet.getByRole("group", { name: "Size" })).toHaveText("");
    await expect(sheet.getByRole("button", { name: "Medium" })).toBeVisible();
  });

  test("a saved stool shows only what it holds", async ({ page }) => {
    await page.goto("/day/");
    await page.getByRole("button", { name: "Add stool type 2" }).click();
    const sheet = page.getByRole("dialog", { name: "Stool" });
    for (const name of ["4–6 pellets", "Medium", "Dark brown", "30+"]) await sheet.getByRole("button", { name, exact: true }).click();
    await sheet.getByRole("textbox", { name: "Note" }).fill("After lunch");
    await sheet.getByRole("button", { name: "Done" }).click();
    await chooseInWeek(page.locator(".stretch:not([inert])").getByRole("button", { name: /^Type 2 at/ }).last());
    await expect(sheet.locator("dt")).toHaveText(["Type", "Day", "Time", "Pellets", "Size", "Colour", "Time on toilet", "Note"]);
    await expect(sheet.locator("dd")).toHaveText(["2", /^\w+day \d+ \w+/, /^\d\d:\d\d$/, "4–6", "Medium", "Dark brown", "30+ min", "After lunch"]);
    // Every row is as tall as the others, from side to side, right below the one before. A note stands below its name.
    const rows = await sheet.evaluate((box) => {
      const at = (one: Element) => one.getBoundingClientRect();
      const [names, values] = [[...box.querySelectorAll("dt:not(.long)")].map(at), [...box.querySelectorAll("dd:not(.long)")].map(at)];
      return {
        tall: [...new Set(names.map((one) => Math.round(one.height)))],
        gaps: [Math.round(names[0].top - at(box.querySelector("header")!).bottom), ...names.slice(1).map((one, i) => Math.round(one.top - names[i].bottom)), ...values.map((one, i) => Math.round(one.left - names[i].right))].filter(Boolean),
        ends: [Math.round(names[0].left - at(box).left), Math.round(at(box).right - values[0].right)],
      };
    });
    expect(rows).toEqual({ tall: [44], gaps: [], ends: [0, 0] });
    // The bin and Done stand as far from the edge as the words below them.
    const bar = await sheet.evaluate((box) => {
      const text = (one: Element) => {
        const range = document.createRange();
        range.selectNodeContents(one);
        return range.getBoundingClientRect();
      };
      const edge = box.getBoundingClientRect();
      return { bin: box.querySelector("header svg path")!.getBoundingClientRect().left - edge.left, name: text(box.querySelector("dt")!).left - edge.left, done: edge.right - text([...box.querySelectorAll("header button")].at(-1)!).right };
    });
    for (const side of Object.values(bar)) expect(Math.abs(side - 16)).toBeLessThan(1);
  });

  test("two short sections share a row while they follow each other", async ({ page }) => {
    await page.goto("/day/");
    await page.getByRole("button", { name: "Add stool type 4" }).click();
    const sheet = page.getByRole("dialog", { name: "Stool" });
    // Both at the same moment, as the sheet slides up.
    const below = () =>
      sheet.evaluate((element) => {
        const top = (name: string) => [...element.querySelectorAll("h3")].find((heading) => heading.textContent === name)!.getBoundingClientRect().top;
        return Math.round(top("Size") - top("Pieces"));
      });
    expect(await below()).toBe(0);
    // Moved apart, each has a row of its own.
    await sheet.getByRole("button", { name: "Done" }).click();
    await page.getByRole("button", { name: "Edit stool" }).click();
    const move = page.getByRole("button", { name: "Move Size" });
    await move.focus();
    await page.keyboard.press("ArrowDown");
    await page.getByRole("button", { name: "Done" }).click();
    await page.getByRole("button", { name: "Add stool type 4" }).click();
    expect(await below()).toBeGreaterThan(0);
    await sheet.getByRole("button", { name: "Done" }).click();
    await page.getByRole("button", { name: "Edit stool" }).click();
    await move.focus();
    await page.keyboard.press("ArrowUp");
    await page.getByRole("button", { name: "Done" }).click();
    await page.getByRole("button", { name: "Add stool type 4" }).click();
    expect(await below()).toBe(0);

    // Archiving one takes away only that one, and the other gets the row.
    await sheet.getByRole("button", { name: "Done" }).click();
    await page.getByRole("button", { name: "Edit stool" }).click();
    await archive(page, "Archive Pieces");
    await page.getByRole("button", { name: "Done" }).click();
    await page.getByRole("button", { name: "Add stool type 4" }).click();
    await expect(sheet.getByRole("heading", { name: "Pieces" })).toHaveCount(0);
    const row = sheet.getByRole("group", { name: "Size" });
    await expect(row).toBeVisible();
    expect(await row.evaluate((element) => element.clientWidth === element.closest("dialog")!.clientWidth)).toBe(true);
  });

  test("the text is readable on every box of the week", async ({ page }) => {
    await page.goto("/day/");
    for (const type of [1, 4, 7]) {
      await page.getByRole("button", { name: `Add stool type ${type}` }).click();
      await page.getByRole("dialog").getByRole("button", { name: "Done" }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
    }
    const contrast = await page.evaluate(() => {
      const light = (colour: string) => {
        const [r, g, b] = colour.match(/[\d.]+/g)!.map((part) => Number(part) / 255).map((part) => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const all = [...document.querySelectorAll(".day .box")].map((box) => {
        const style = getComputedStyle(box.firstElementChild!);
        const [a, b] = [light(style.color), light(style.backgroundColor)].sort((x, y) => y - x);
        return [box.className, Math.round(((a + 0.05) / (b + 0.05)) * 10) / 10] as const;
      });
      return Object.fromEntries(all);
    });
    expect(Object.keys(contrast).sort()).toEqual(["box c-workout", "box t-hard", "box t-loose", "box t-usual"]);
    for (const ratio of Object.values(contrast)) expect(ratio).toBeGreaterThanOrEqual(4.5);
  });

  test("Home marks a home task and makes the PDF of the sheets", async ({ page }) => {
    await page.goto("/demo/");
    await page.getByRole("button", { name: "Home", exact: true }).click();
    await page.getByRole("button", { name: /^Make the bed/ }).click();
    await page.getByRole("dialog").getByRole("button", { name: "You" }).click();
    await expect(page.getByRole("button", { name: "Make the bed, done by you" })).toBeVisible();
    await page.getByRole("button", { name: "Diary", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Stool" })).toBeVisible();
    await page.getByRole("button", { name: "Home", exact: true }).click();

    await page.getByRole("button", { name: "Print the sheets" }).click();
    // A band stands right against rows, which have their white inside.
    const band = await page.evaluate(() => document.querySelector("dialog h3")!.getBoundingClientRect().top - document.querySelector("dialog .fields")!.getBoundingClientRect().bottom);
    expect(Math.round(band)).toBe(0);
    // Without the phone's share window the file is saved.
    await page.evaluate(() => Object.defineProperty(navigator, "canShare", { value: () => false }));
    const saved = page.waitForEvent("download");
    await page.getByRole("button", { name: "Make PDF" }).click();
    expect((await saved).suggestedFilename()).toMatch(/\.pdf$/);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });

  test("the week in each card stands below the dates, follows a swipe, and stays closed on its own", async ({ page }) => {
    await page.goto("/demo/");
    const strips = page.locator(".week");
    await expect(strips).toHaveCount(3);
    /** How far the columns of the cards are from those of the dates, and how many boxes are cut off. */
    const seen = () =>
      page.evaluate(() => {
        const [dates, ...cards] = [...document.querySelectorAll(".week")].map((strip) => [...strip.querySelectorAll(".stretch:not([inert]) > div")].map((day) => day.getBoundingClientRect()));
        const boxes = [...document.querySelectorAll(".card .stretch:not([inert]) .box > span")].filter((box) => box.getBoundingClientRect().bottom > box.closest(".week")!.getBoundingClientRect().bottom);
        return { off: cards.flatMap((days) => days.map((day, i) => Math.round(Math.max(Math.abs(day.left - dates[i].left), Math.abs(day.right - dates[i].right))))).filter((by) => by > 0).length, days: cards.map((days) => days.length), cut: boxes.length };
      });
    await expect.poll(seen).toEqual({ off: 0, days: [7, 7], cut: 0 });
    // A swipe over any of them moves all three.
    const places = () => strips.evaluateAll((all) => all.map((el) => Math.round(-el.scrollLeft / el.firstElementChild!.clientWidth)));
    const card = (await strips.nth(1).boundingBox())!;
    await page.mouse.move(card.x + card.width / 2, card.y + 20);
    await page.mouse.wheel(-card.width * 0.7, 0);
    await expect.poll(places).toEqual([1, 1, 1]);
    await expect.poll(seen).toEqual({ off: 0, days: [7, 7], cut: 0 });

    const heading = (area: string) => page.getByRole("region", { name: area, exact: true }).getByRole("button", { name: "History", exact: true });
    await heading("Stool").click();
    await expect(strips).toHaveCount(2);
    await loadAgain(page);
    await expect(heading("Stool")).toHaveAttribute("aria-expanded", "false");
    await expect(heading("Workout")).toHaveAttribute("aria-expanded", "true");
    await expect(strips).toHaveCount(2);
  });

  test("a tap on today opens the calendar, and one on another date only goes there", async ({ page }) => {
    await page.goto("/demo/");
    const dates = page.locator(".weekly .stretch:not([inert]) .date");
    const shown = page.getByRole("button", { name: /^Calendar, / });
    await dates.nth(3).click();
    await expect(shown).not.toHaveText("Today");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await dates.last().click();
    await expect(page.getByRole("dialog", { name: "Calendar" })).toBeVisible();
    await expect(shown).toHaveText("Today");
    await goBack(page);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(shown).toHaveText("Today");
  });

  test("a tap that makes the page shorter doesn't move it", async ({ page }) => {
    await page.goto("/demo/");
    const last = page.getByRole("region", { name: "Routines" }).getByRole("button", { name: "Weekdays" });
    await expect(last).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const before = (await last.boundingBox())!.y;
    for (const on of [false, true, false]) {
      await last.press("Space");
      await expect(last).toHaveAttribute("aria-expanded", String(on));
      expect(Math.round((await last.boundingBox())!.y - before)).toBe(0);
    }
  });

  test("a window ends right below the last thing in it", async ({ page }) => {
    const under = () => page.getByRole("dialog").last().evaluate((box) => {
      const body = box.querySelector(".body")!;
      body.scrollTop = body.scrollHeight;
      return Math.round(box.getBoundingClientRect().bottom - body.lastElementChild!.getBoundingClientRect().bottom);
    });
    const button = (name: string | RegExp) => page.getByRole("button", { name }).first();
    // Below rows there is nothing.
    await page.goto("/demo/trends/");
    await button(/Show them$/).click();
    await page.getByRole("dialog").getByRole("button", { name: /^Type/ }).first().click();
    await expect.poll(under).toBe(0);
    for (const name of ["Settings", "Calendar", "Edit stool"]) {
      await page.goto("/day/");
      await button(name).click();
      await expect.poll(under).toBe(0);
    }
    // Below a box there is as much as between boxes, 8px and at most a part of one.
    await page.goto("/day/");
    await button("Add stool type 4").click();
    await expect.poll(under).toBeLessThan(10);
  });

  test("Trends follows the period, and Back closes only an exercise", { tag: "@computer" }, async ({ page }) => {
    await page.goto("/demo/trends/");
    const period = page.getByRole("combobox", { name: "Period" });
    await expect(period).toHaveValue(/months|Everything/);
    await period.selectOption("2 months");
    await page.getByRole("button", { name: "Deadlift" }).click();
    const sheet = page.getByRole("dialog", { name: "Deadlift" });
    const graph = sheet.getByRole("slider");
    const last = await graph.getAttribute("aria-valuetext");
    await graph.press("ArrowLeft");
    await expect(graph).not.toHaveAttribute("aria-valuetext", last!);
    await sheet.getByRole("combobox", { name: "Period" }).selectOption("Everything");
    await goBack(page);
    await expect(sheet).toHaveCount(0);
    await expect(period).toHaveValue("Everything");
    // Stool shows days, weeks or months. The one that is chosen opens to its stools, each to its record, and a kind shows its share.
    const graphed = page.getByRole("slider", { name: /^Stool/ });
    const axis = () => graphed.locator(".axis").allTextContents();
    await period.selectOption("1 week");
    expect((await axis()).slice(-7)).toEqual(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]);
    await period.selectOption("3 months");
    expect((await axis()).at(-1)).toMatch(/^\d+ \w+$/);
    const week = await graphed.getAttribute("aria-valuetext");
    await graphed.press("ArrowLeft");
    await expect(graphed).not.toHaveAttribute("aria-valuetext", week!);
    await page.getByRole("button", { name: /Show them$/ }).click();
    await page.getByRole("dialog").getByRole("button", { name: /^Type/ }).first().click();
    await expect(page.getByRole("dialog")).toHaveCount(2);
    // A sheet takes the phone's Back a moment after it is there, sooner than any finger.
    await page.waitForFunction(() => history.state?.layer);
    await goBack(page);
    await expect(page.getByRole("dialog")).toHaveCount(1);
    await goBack(page);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.getByRole("button", { name: "Usual 3–5" }).click();
    // Every bar of the card shows only that too.
    for (const bar of await page.locator(".c-stool .split-bar.tall").all()) await expect(bar).toHaveAttribute("aria-label", /^\d+% usual 3–5$/);
    await period.selectOption("Everything");
    // Loading again stays on the place one went to.
    await page.getByRole("button", { name: "Diary", exact: true }).click();
    await loadAgain(page);
    await expect(page.getByRole("button", { name: "Add stool type 4" })).toBeVisible();
    // A card opens its own trends. Back closes a sheet there first, then leads to the same spot of Day.
    await page.setViewportSize({ width: 375, height: 420 });
    await page.getByRole("button", { name: "Workout trends" }).evaluate((one) => one.scrollIntoView({ block: "center" }));
    const spot = await page.evaluate(() => window.scrollY);
    await page.getByRole("button", { name: "Workout trends" }).click();
    await expect(page.getByRole("heading", { name: "Trends" })).toBeAttached();
    await expect(page.getByRole("heading", { name: "Workout" })).toBeInViewport();
    // Only that card is open, and a tap on another opens it too.
    const stool = page.getByRole("button", { name: /^Stool/ });
    await expect(stool).toHaveAttribute("aria-expanded", "false");
    await expect(page.locator(".c-stool .graph")).toHaveCount(0);
    await stool.click();
    await expect(page.locator(".c-stool .graph").first()).toBeVisible();
    await page.getByRole("button", { name: "Deadlift" }).click();
    await goBack(page);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Trends" })).toBeAttached();
    await goBack(page);
    await expect(page.getByRole("button", { name: "Add stool type 4" })).toBeAttached();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(spot);
    await page.getByRole("button", { name: "Stool trends" }).click();
    await expect(page.getByRole("heading", { name: "Trends" })).toBeInViewport();
    await expect(page.locator(".c-stool .graph").first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Deadlift" })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
});
