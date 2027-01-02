// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { leaveScreen } from "@/testing/leaveScreen";
import type { Source } from "@/data/DataProvider";
import { imitateServer } from "@/data/imitation";
import { openStore } from "@/data/store";
import type { Row } from "@/data/tables";
import { DayScreen } from "./DayScreen";
import { addDays, clockOf, dayAndMonth, dayOf, earlierDay, momentOf, wholeDay } from "./time";

const ME = "me";
let far: ReturnType<typeof imitateServer>;
let source: Source;
let n = 0;
const today = dayOf(new Date());

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
});
beforeEach(async () => {
  far = imitateServer();
  source = { store: await openStore(`screen-${++n}`), server: far.server, owner: ME };
});
afterEach(async () => {
  await leaveScreen();
  vi.restoreAllMocks();
  source.store.close();
});

/** A record with a value in every column, also those Day doesn't show. */
const full = (more: Row = {}): Row => ({
  id: "s1", user_id: ME, date: today, logged_at: momentOf(addDays(today, -1), "09:38"), bristol_scores: [2], color: "Rust", floatation: "Floats", amount: "1 pellet", piece_amount: "1–2 pieces", size: "Small",
  characteristics: ["Smelly", "Own word"], hygiene: ["Clean", "Water"], symptoms: ["Urgency"], time_on_toilet_minutes: 12, note: "Mine", import_source: "sheet", updated_at: "2026-12-24T08:00:00.123456+00:00", ...more,
});
const open = async () => {
  const opened = async () => source;
  render(<DayScreen open={opened} />);
  await screen.findByRole("heading", { name: "Stool" });
  await waitFor(async () => expect(await source.store.rows(ME, "stool_logs")).toHaveLength(far.rows("stool_logs").length));
};
const tap = (name: string | RegExp, within1: HTMLElement = document.body) => fireEvent.click(within(within1).getByRole("button", { name }));
/** The dates in the card of an area. */
const datesOf = (area: string) => within(screen.getByRole("region", { name: new RegExp(`^${area}: `) }));
const sheet = () => screen.findByRole("dialog");
/** The saved stool on screen, opened to change it. */
const change = async () => {
  const panel = await sheet();
  tap("Edit", panel);
  return panel;
};
const stools = () => far.rows("stool_logs");

describe("before the records have been here", () => {
  it("says so, and offers nothing to add", async () => {
    far.put("stool_logs", full());
    far.state.down = true;
    const opened = async () => source;
    render(<DayScreen open={opened} />);
    expect(await screen.findByText(/Couldn’t load your records/)).toBeVisible();
    expect(screen.queryByRole("heading", { name: "Stool" })).toBeNull();
    tap("Try again");
    expect(screen.getByText("Loading your records…")).toBeVisible();
    await screen.findByText(/Couldn’t load your records/);
    far.state.down = false;
    tap("Try again");
    expect(await screen.findByRole("heading", { name: "Stool" })).toBeVisible();
    expect(screen.getByRole("button", { name: /^Type 2 at/ })).toBeVisible();
  });

  it("tries again without being asked", async () => {
    const waits: (() => void)[] = [];
    const real = window.setInterval;
    vi.spyOn(window, "setInterval").mockImplementation(((work: () => void, ms: number) => (waits.push(work), real(work, ms))) as typeof window.setInterval);
    far.put("stool_logs", full());
    far.state.down = true;
    const opened = async () => source;
    render(<DayScreen open={opened} />);
    await screen.findByText(/Couldn’t load your records/);
    far.state.down = false;
    waits.forEach((work) => work());
    expect(await screen.findByRole("button", { name: /^Type 2 at/ })).toBeVisible();
  });
});

describe("stool on Day", () => {
  it("is saved by the first tap with the time of that moment, then changed tap by tap", async () => {
    await open();
    tap("Add stool type 1");
    const panel = await sheet();
    await waitFor(() => expect(stools()).toMatchObject([{ user_id: ME, date: today, bristol_scores: [1] }]));
    expect(Math.abs(Date.parse(String(stools()[0].logged_at)) - Date.now())).toBeLessThan(5000);
    tap("Type 2", panel);
    tap("Symptoms", panel);
    tap("Urgency", panel);
    tap("Brown", panel);
    tap("10", panel);
    fireEvent.change(within(panel).getByLabelText("Note"), { target: { value: "żółć 🙂" } });
    tap("Done", panel);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(stools()).toMatchObject([{ bristol_scores: [1, 2], symptoms: ["Urgency"], color: "Brown", time_on_toilet_minutes: 10, note: "żółć 🙂" }]));
    expect(stools()).toHaveLength(1);
  });

  it("changes one thing and leaves every other column as it was", async () => {
    far.put("stool_logs", full());
    await open();
    fireEvent.click(await screen.findByRole("button", { name: /^Type 2 at/ }));
    const panel = await change();
    expect(within(panel).getByRole("button", { name: "Own word" })).toHaveAttribute("aria-pressed", "true");
    expect(within(panel).getByRole("button", { name: "12" })).toHaveAttribute("aria-pressed", "true");
    tap("Large", panel);
    await waitFor(() => expect(stools()[0].size).toBe("Large"));
    const { updated_at, size, ...rest } = stools()[0];
    const { updated_at: before, size: was, ...same } = full();
    expect([updated_at === before, size, was]).toEqual([false, "Large", "Small"]);
    expect(rest).toEqual(same);
  });

  it("keeps 30+ apart from exactly 30", async () => {
    far.put("stool_logs", full());
    await open();
    fireEvent.click(await screen.findByRole("button", { name: /^Type 2 at/ }));
    const panel = await change();
    const time = () => [stools()[0].time_on_toilet_minutes, stools()[0].time_on_toilet_or_more];
    tap("30+", panel);
    await waitFor(() => expect(time()).toEqual([30, true]));
    expect(within(panel).getByRole("button", { name: "30" })).toHaveAttribute("aria-pressed", "false");
    tap("30", panel);
    await waitFor(() => expect(time()).toEqual([30, false]));
    tap("30+", panel);
    tap("30+", panel);
    await waitFor(() => expect(time()).toEqual([null, false]));
  });

  it("changes nothing when it is only opened and closed", async () => {
    far.put("stool_logs", full());
    await open();
    fireEvent.click(await screen.findByRole("button", { name: /^Type 2 at/ }));
    tap("Done", await sheet());
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(far.calls).toEqual([]);
  });

  it("on an earlier day starts at the hour it is now, and takes another from the wheels", async () => {
    await open();
    const day = addDays(today, -2);
    fireEvent.click(datesOf("Stool").getByRole("button", { name: wholeDay(day) }));
    const before = momentOf(day, clockOf(new Date()));
    tap("Add stool type 5");
    expect(stools()).toHaveLength(0);
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Record" }));
    const panel = await sheet();
    await waitFor(() => expect(stools()).toMatchObject([{ date: day, bristol_scores: [5] }]));
    expect([before, momentOf(day, clockOf(new Date()))]).toContain(stools()[0].logged_at);
    tap("Symptoms", panel);
    tap("Mucus", panel);
    fireEvent.click(within(panel).getByRole("button", { name: new RegExp(`^${earlierDay(day, today)}, \\d\\d:\\d\\d$`) }));
    for (const [name, index] of [["Hours", 7], ["Minutes", 5]] as const) {
      const wheel = within(panel).getByRole("spinbutton", { name });
      wheel.scrollTop = index * 34;
      fireEvent.scroll(wheel);
    }
    await waitFor(() => expect(stools()).toMatchObject([{ date: day, logged_at: momentOf(day, "07:05"), bristol_scores: [5], symptoms: ["Mucus"] }]));
    expect(stools()).toHaveLength(1);
  });

  it("goes back to today once the day has turned, and keeps an earlier day until then", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(`${today}T20:00`) });
    try {
      await open();
      const chosen = () => datesOf("Stool").getAllByRole("button", { pressed: true }).map((one) => one.getAttribute("aria-label"));
      fireEvent.click(datesOf("Stool").getByRole("button", { name: wholeDay(addDays(today, -2)) }));
      expect(chosen()).toEqual([wholeDay(addDays(today, -2))]);
      vi.setSystemTime(new Date(`${addDays(today, 1)}T02:30`));
      fireEvent(document, new Event("visibilitychange"));
      expect(chosen()).toEqual([wholeDay(addDays(today, -2))]);
      vi.setSystemTime(new Date(`${addDays(today, 1)}T08:00`));
      fireEvent(document, new Event("visibilitychange"));
      expect(chosen()).toEqual([wholeDay(addDays(today, 1))]);
      tap("Add stool type 4");
      await sheet();
      await waitFor(() => expect(stools()).toMatchObject([{ date: addDays(today, 1) }]));
    } finally {
      vi.useRealTimers();
    }
  });

  it("after midnight still counts for the day before, until 3", async () => {
    const night = new Date(`${addDays(today, 1)}T01:30`);
    vi.useFakeTimers({ toFake: ["Date"], now: night });
    try {
      await open();
      tap("Add stool type 4");
      await sheet();
      await waitFor(() => expect(stools()).toMatchObject([{ date: today, logged_at: night.toISOString() }]));
    } finally {
      vi.useRealTimers();
    }
  });

  it("just added goes away with Cancel, and asks first once it holds something", async () => {
    await open();
    tap("Add stool type 4");
    tap("Cancel", await sheet());
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(stools()).toEqual([]));
    tap("Add stool type 4");
    const panel = await sheet();
    tap("Symptoms", panel);
    tap("Urgency", panel);
    tap("Cancel", panel);
    const question = await screen.findByRole("alertdialog");
    tap("Keep editing", question);
    expect(screen.queryByRole("alertdialog")).toBeNull();
    tap("Cancel", panel);
    tap("Discard", await screen.findByRole("alertdialog"));
    await waitFor(async () => expect(await source.store.rows(ME, "stool_logs")).toEqual([]));
    await waitFor(() => expect(stools()).toEqual([]));
  });

  it("shows the new name of a word on every stool, and changes none of them", async () => {
    far.put("stool_logs", full());
    far.put("stool_options", { id: "o1", user_id: ME, kind: "characteristic", label: "Smelly", sort_order: 0, is_archived: false, updated_at: "2026-12-01T08:00:00Z" });
    await open();
    const before = structuredClone(stools());
    tap("Edit stool");
    tap("Edit Details", await sheet());
    tap("Edit Smelly", await sheet());
    const inside = screen.getByRole("dialog", { name: "Edit choice" });
    // A stool has it, so it can't be deleted.
    expect(within(inside).queryByRole("button", { name: "Delete" })).toBeNull();
    fireEvent.change(within(inside).getByLabelText("Name"), { target: { value: "Strong smell" } });
    tap("Save", inside);
    await waitFor(() => expect(far.rows("user_preferences")).toMatchObject([{ prefs: { names: { "stool:how": { Smelly: "Strong smell" } } } }]));
    expect(await screen.findByRole("button", { name: "Edit Strong smell" })).toBeVisible();
    tap("Done", await sheet());
    fireEvent.click(await screen.findByRole("button", { name: /^Type 2/ }));
    expect(within(await sheet()).getByText(/Strong smell/)).toBeVisible();
    expect(screen.queryByText(/Smelly/)).toBeNull();
    expect(stools()).toEqual(before);
  });

  it("says so when the phone can't store it, keeps what was typed and saves it on the next try", async () => {
    await open();
    const real = IDBObjectStore.prototype.put;
    const full1 = vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(() => {
      throw new DOMException("Full", "QuotaExceededError");
    });
    tap("Add stool type 4");
    expect(await screen.findByText(/Not saved/)).toBeVisible();
    expect(screen.queryByRole("dialog")).toBeNull();
    full1.mockImplementation(function (this: IDBObjectStore, ...args) {
      return real.apply(this, args);
    });
    tap("Add stool type 4");
    const panel = await sheet();
    full1.mockImplementation(() => {
      throw new DOMException("Full", "QuotaExceededError");
    });
    fireEvent.change(within(panel).getByLabelText("Note"), { target: { value: "Keep me" } });
    tap("Done", panel);
    expect(await within(panel).findByText(/Not saved/)).toBeVisible();
    expect(within(panel).getByLabelText("Note")).toHaveValue("Keep me");
    full1.mockRestore();
    tap("Try again", panel);
    await waitFor(() => expect(stools()).toMatchObject([{ note: "Keep me" }]));
  });

  it("stays on the phone without a connection, says so, and is sent afterwards", async () => {
    await open();
    far.state.down = true;
    tap("Add stool type 3");
    tap("Done", await sheet());
    expect(await screen.findByText("No connection: 1 change is only on this phone")).toBeVisible();
    expect(stools()).toEqual([]);
    far.state.down = false;
    window.dispatchEvent(new Event("online"));
    await waitFor(() => expect(stools()).toHaveLength(1));
    await waitFor(() => expect(screen.queryByText(/only on this phone/)).toBeNull());
  });

  it("says that records may be old when it can't be reached", async () => {
    await open();
    far.state.down = true;
    window.dispatchEvent(new Event("online"));
    expect(await screen.findByText("No connection: this may not be the latest")).toBeVisible();
    far.state.down = false;
    window.dispatchEvent(new Event("online"));
    await waitFor(() => expect(screen.queryByText(/No connection/)).toBeNull());
  });

  it("changed on two devices shows both and overwrites neither until answered", async () => {
    far.put("stool_logs", full());
    await open();
    far.put("stool_logs", full({ note: "Theirs", updated_at: "2026-12-24T09:00:00.000001+00:00" }));
    fireEvent.click(await screen.findByRole("button", { name: /^Type 2 at/ }));
    const panel = await change();
    tap("Large", panel);
    tap("Done", panel);
    fireEvent.click(await screen.findByRole("button", { name: /1 change needs your answer/ }));
    expect(stools()).toMatchObject([{ note: "Theirs", size: "Small" }]);
    const problems = await sheet();
    expect(within(problems).getByText(/Theirs/)).toBeVisible();
    expect(within(problems).getByText(/Large/)).toBeVisible();
    expect(within(problems).getAllByRole("columnheader").map((side) => side.textContent)).toEqual([expect.stringMatching(/^Other device24 Dec, /), expect.stringMatching(/^Here/)]);
    tap("Keep new", problems);
    await waitFor(() => expect(stools()).toMatchObject([{ note: "Mine", size: "Large" }]));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("closes when it was deleted on another device", async () => {
    far.put("stool_logs", full());
    await open();
    fireEvent.click(await screen.findByRole("button", { name: /^Type 2 at/ }));
    await change();
    far.drop("stool_logs", full());
    window.dispatchEvent(new Event("online"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
});

describe("the calendar", () => {
  it("moves only its own card to an older day, and leads back from there", async () => {
    const day = addDays(today, -20);
    far.put("stool_logs", full({ id: "old", date: day, logged_at: momentOf(day, "10:15"), symptoms: ["Mucus"] }));
    await open();
    tap("Stool calendar");
    const panel = await sheet();
    fireEvent.change(within(panel).getByRole("combobox", { name: "Month" }), { target: { value: day.slice(0, 7) } });
    fireEvent.click(within(panel).getByRole("button", { name: /1 stool/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Type 2 at 10:15" }));
    const opened = await change();
    expect(within(opened).getByRole("button", { name: "Mucus" })).toHaveAttribute("aria-pressed", "true");
    tap("Done", opened);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.queryByRole("region", { name: "Stool: This week" })).toBeNull();
    expect(screen.getByRole("button", { name: `Log · ${earlierDay(day, today)}` })).toBeVisible();
    const on = (area: string) => datesOf(area).getByRole("button", { pressed: true }).getAttribute("aria-label");
    expect([on("Stool"), on("Workout")]).toEqual([wholeDay(day), wholeDay(today)]);
    expect(screen.queryByRole("button", { name: "Workout: back to today" })).toBeNull();
    tap("Stool: back to today");
    expect(on("Stool")).toBe(wholeDay(today));
    // A tap on today opens the calendar of that card.
    tap(wholeDay(today), screen.getByRole("region", { name: "Workout: This week" }));
    const calendar = await sheet();
    const before = addDays(`${today.slice(0, 7)}-01`, -1);
    fireEvent.change(within(calendar).getByRole("combobox", { name: "Month" }), { target: { value: before.slice(0, 7) } });
    fireEvent.click(within(calendar).getByRole("button", { name: new RegExp(`^${dayAndMonth(before)}`) }));
    expect([on("Stool"), on("Workout")]).toEqual([wholeDay(today), wholeDay(before)]);
    tap("Workout: back to today");
    expect(on("Workout")).toBe(wholeDay(today));
  });

  it("goes a month back or on with a swipe over the days, never past this month, and taps no day", async () => {
    await open();
    tap("Stool calendar");
    const panel = await sheet();
    const month = within(panel).getByRole("combobox", { name: "Month" }) as HTMLSelectElement;
    const swipe = (across: number, down = 0) => {
      const day = within(panel).getAllByRole("button", { name: new RegExp(`^1 `) })[0];
      fireEvent.pointerDown(day, { isPrimary: true, clientX: 200, clientY: 200 });
      fireEvent.pointerUp(day, { isPrimary: true, clientX: 200 + across, clientY: 200 + down });
      if (day.isConnected) fireEvent.click(day);
      expect(screen.getByRole("dialog")).toBe(panel);
    };
    const now = today.slice(0, 7);
    swipe(-120);
    expect(month.value).toBe(now);
    swipe(120, 10);
    expect(month.value).toBe(addDays(`${now}-01`, -1).slice(0, 7));
    swipe(-120);
    expect(month.value).toBe(now);
  });

  it("hides the dates of a card and shows them again", async () => {
    await open();
    tap("Stool week");
    expect(screen.queryByRole("region", { name: "Stool: This week" })).toBeNull();
    expect(screen.getByRole("region", { name: "Workout: This week" })).toBeVisible();
    tap("Stool week");
    expect(screen.getByRole("region", { name: "Stool: This week" })).toBeVisible();
  });

  it("shows four of a day until all are asked for", async () => {
    for (let i = 1; i <= 5; i++) far.put("stool_logs", full({ id: `s${i}`, logged_at: momentOf(today, `0${i}:00`) }));
    await open();
    tap("Stool calendar");
    const panel = await sheet();
    const squares = () => within(panel).getByRole("button", { name: /5 stools/ }).querySelectorAll(".squares > i").length;
    expect(squares()).toBe(4);
    tap("Show all", panel);
    expect(squares()).toBe(5);
    tap("Show less", panel);
    expect(squares()).toBe(4);
  });

  it("marks a day of the period, in the week too", async () => {
    far.put("period_logs", { id: "p", user_id: "me", date: today, intensity: "medium", collection_methods: [], updated_at: momentOf(today, "05:00") });
    await open();
    expect(await screen.findAllByRole("button", { name: /, period$/ })).toHaveLength(4);
    tap("Stool calendar");
    expect(within(await sheet()).getByRole("button", { name: /, period$/ })).toBeVisible();
  });

  it("marks days of the period in its own calendar, and asks before one from before goes", async () => {
    const [begin, before] = [`${today.slice(0, 7)}-01`, addDays(`${today.slice(0, 7)}-01`, -1)];
    far.put("period_logs", { id: "p", user_id: "me", date: before, intensity: "Heavy", collection_methods: ["Cup"], updated_at: momentOf(before, "05:00") });
    await open();
    fireEvent.click(await screen.findByRole("button", { name: /^Period/ }));
    const panel = await sheet();
    await within(panel).findByRole("heading", { name: "Tap your days" });
    const day = (date: string) => within(panel).getByRole("button", { name: new RegExp(`^${dayAndMonth(date)}(,|$)`) });
    const kept = () => far.rows("period_logs").map(({ date, intensity }) => [date, intensity ?? null]).sort();
    fireEvent.click(day(begin));
    await waitFor(() => expect(kept()).toEqual([[before, "Heavy"], [begin, null]]));
    await waitFor(() => expect(day(begin)).toHaveAccessibleName(/, period$/));
    fireEvent.click(day(begin));
    await waitFor(() => expect(kept()).toEqual([[before, "Heavy"]]));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    fireEvent.change(within(panel).getByRole("combobox", { name: "Month" }), { target: { value: before.slice(0, 7) } });
    fireEvent.click(day(before));
    tap("Cancel", await screen.findByRole("alertdialog"));
    expect(kept()).toEqual([[before, "Heavy"]]);
    fireEvent.click(day(before));
    tap("Delete", await screen.findByRole("alertdialog"));
    await waitFor(() => expect(kept()).toEqual([]));
  });

  it("shows only what is chosen in the legend, and all again with nothing chosen", async () => {
    far.put("stool_logs", full({ id: "hard", bristol_scores: [1], logged_at: momentOf(today, "05:00") }));
    far.put("stool_logs", full({ id: "loose", bristol_scores: [7], logged_at: momentOf(today, "06:00") }));
    far.put("period_logs", { id: "p", user_id: "me", date: today, intensity: "medium", collection_methods: [], updated_at: momentOf(today, "05:00") });
    await open();
    tap("Stool calendar");
    const panel = await sheet();
    const now = () => within(panel).getAllByRole("button", { pressed: true })[0].getAttribute("aria-label")!.replace(/^[^,]+/, "");
    expect(now()).toBe(", period, 2 stools at 05:00 and 06:00");
    tap("Hard", panel);
    expect(now()).toBe(", 1 stool at 05:00");
    tap("Loose", panel);
    expect(now()).toBe(", 2 stools at 05:00 and 06:00");
    tap("Hard", panel);
    tap("Loose", panel);
    tap("Normal", panel);
    expect(now()).toBe("");
    tap("Period", panel);
    expect(now()).toBe(", period");
    tap("Normal", panel);
    tap("Period", panel);
    expect(now()).toBe(", period, 2 stools at 05:00 and 06:00");
  });

  it("adds one stool however quickly the type is tapped", async () => {
    await open();
    tap("Add stool type 4");
    tap("Add stool type 4");
    await sheet();
    await waitFor(() => expect(stools().length).toBeGreaterThan(0));
    await new Promise((later) => setTimeout(later, 50));
    expect(stools()).toHaveLength(1);
  });

  it("gives a word that isn't offered any more back after a slip", async () => {
    far.put("stool_logs", full({ amount: "2–3 pieces", piece_amount: null }));
    await open();
    fireEvent.click(await screen.findByRole("button", { name: /^Type 2 at/ }));
    const panel = await change();
    for (const [name, column, value] of [["Own word", "characteristics", "Smelly"], ["Rust", "color", null], ["12", "time_on_toilet_minutes", null], ["2–3 pieces", "amount", null]] as const) {
      tap(name, panel);
      await waitFor(() => expect(stools()[0][column] ?? null).toEqual(value === "Smelly" ? ["Smelly"] : value));
      tap(name, panel);
      await waitFor(() => expect(within(panel).getByRole("button", { name })).toHaveAttribute("aria-pressed", "true"));
    }
    await waitFor(() => expect(stools()).toMatchObject([{ characteristics: ["Smelly", "Own word"], color: "Rust", time_on_toilet_minutes: 12 }]));
  });

  it("keeps Paper and Cleaned with apart, which are stored together", async () => {
    await open();
    tap("Edit stool");
    tap("Edit Cleaned with", await sheet());
    tap("Add to Cleaned with");
    const field = within(screen.getByRole("dialog", { name: "New choice" })).getByLabelText("Name");
    fireEvent.change(field, { target: { value: "dirty" } });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(await screen.findByRole("alert")).toHaveTextContent("It’s already in Paper.");
    expect(far.rows("stool_options")).toHaveLength(0);
  });

  it("belongs to the new day when the screen hasn't noticed it yet", async () => {
    await open();
    const tomorrow = addDays(today, 1);
    const now = Date.parse(momentOf(tomorrow, "03:00"));
    vi.spyOn(Date, "now").mockReturnValue(now);
    const Real = Date;
    vi.stubGlobal("Date", class extends Real {
      constructor(...given: [] | [string]) {
        super(...((given.length ? given : [now]) as [string]));
      }
    });
    tap("Add stool type 4");
    await waitFor(() => expect(stools()).toMatchObject([{ date: tomorrow }]));
    vi.unstubAllGlobals();
  });
});
