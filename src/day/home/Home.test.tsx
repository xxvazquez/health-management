// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { leaveScreen } from "@/testing/leaveScreen";
import type { Source } from "@/data/DataProvider";
import { imitateServer } from "@/data/imitation";
import { openStore } from "@/data/store";
import type { Row } from "@/data/tables";
import { DayScreen } from "../DayScreen";
import { addDays, dayOf, momentOf, weekStart } from "../time";
import { comesIn, countOf, isLate, markedAt, moveTask, nextEmail, tasksFrom, type Covers, type Done, type HomeTask, type Repeat, eachOf, sidesOf, startOf } from "./home";

const ME = "me";
const today = dayOf(new Date());
let far: ReturnType<typeof imitateServer>;
let source: Source;
let n = 0;

beforeAll(() => {
  window.scrollTo = () => undefined;
});
beforeEach(async () => {
  far = imitateServer();
  source = { store: await openStore(`home-${++n}`), server: far.server, owner: ME, example: true };
  far.put("partner_links", { id: "k", user_id: ME, user_a_id: ME, user_b_id: "partner" });
  put("di", { name: "Dishes", per_period: 2 });
  put("be", { name: "Bed", sort_order: 1 });
  put("ba", { name: "Bathroom", repeat: "weekly", sort_order: 2 });
});
afterEach(async () => {
  await leaveScreen();
  vi.restoreAllMocks();
  source.store.close();
});

const put = (id: string, more: Row) => far.put("home_tasks", { id, user_id: ME, name: id, category: "Kitchen", is_shared: true, repeat: "daily", per_period: 1, sort_order: 0, is_archived: false, print_only: false, updated_at: "2026-12-01T08:00:00Z", ...more });
const did = (id: string, task_id: string, date: string, more: Row = {}) => far.put("home_task_entries", { id, user_id: ME, task_id, person_id: ME, month: `${date.slice(0, 7)}-01`, date, covers: "day", amount: 1, ...more });
const press = async (name: string | RegExp, inside?: HTMLElement) => fireEvent.click(await (inside ? within(inside) : screen).findByRole("button", { name }));
const entries = () => far.rows("home_task_entries");
/** Goes on to the next one who does the tasks, and it must be this one. */
const nextPerson = async (name: string) => {
  await press(/^Done by/);
  await screen.findByRole("button", { name: `Done by ${name}` });
};
const start = async (paper = false) => {
  if (paper) far.put("home_settings", { owner_id: ME, user_id: ME, prefs: { tracking: "paper" }, updated_at: "2026-12-01T08:00:00Z" });
  render(<DayScreen open={async () => source} />);
  await press("Home");
  await screen.findByRole("heading", { name: "Our home" });
  await waitFor(async () => expect(await source.store.rows(ME, "home_tasks")).toHaveLength(far.rows("home_tasks").length));
};

const track = async (place: string) => {
  await press("Edit our home");
  const turn = await screen.findByRole("switch", { name: "Track on paper" });
  if ((turn as HTMLInputElement).checked !== (place === "paper")) fireEvent.click(turn);
  await press("Done");
};

it("opens on Home from the link in an email, until one goes to Diary", async () => {
  window.history.replaceState(null, "", "/#shared");
  render(<DayScreen open={async () => source} />);
  await screen.findByRole("heading", { name: "Our home" });
  await press("Diary");
  expect(window.location.hash).toBe("");
  expect(screen.queryByRole("heading", { name: "Our home" })).not.toBeInTheDocument();
});

it("marks a task with one tap for whoever is chosen, never more often than it is planned, and takes it back", async () => {
  put("di", { name: "Dishes", per_period: 3 });
  await start();
  const people = (all: (string | null)[]) => waitFor(() => expect(entries().map((row) => row.person_id)).toEqual(all));
  await press("Bed");
  await waitFor(() => expect(entries()).toMatchObject([{ task_id: "be", person_id: ME, date: today, covers: "day", amount: 1 }]));
  // What one did, the other can't change by a tap: a window shows who did it and only offers what changes it, and closing it changes nothing.
  await nextPerson("Partner");
  await press("Bed, done by you");
  expect(within(await screen.findByRole("group", { name: "Who did it" })).getAllByRole("button").map((one) => one.textContent)).toEqual([expect.stringContaining("You"), expect.stringContaining("Both")]);
  fireEvent(await screen.findByRole("dialog"), new Event("cancel", { cancelable: true }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  await people([ME]);
  // Both take the place of one, and another tap takes it back.
  await nextPerson("Both");
  await press("Bed, done by you");
  await people([null]);
  await press("Bed, done by Both");
  await people([]);
  await nextPerson("You");
  await press("Dishes");
  await people([ME]);
  expect(await screen.findByRole("button", { name: "Dishes, done by you" })).toHaveTextContent("1 of 3");
  await nextPerson("Partner");
  await press("Dishes, done by you");
  await people([ME, "partner"]);
  await press("Dishes, done by Both");
  await people([ME, "partner", "partner"]);
  await waitFor(() => expect(screen.getByRole("button", { name: "Dishes, done by Both" })).not.toHaveTextContent("of 3"));
});

it("counts a task of several times a month over the month, and takes back only that day", async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-24T12:00") });
  try {
    put("wi", { name: "Windows", repeat: "monthly", per_period: 3 });
    did("nov", "wi", "2026-11-30");
    did("dec", "wi", "2026-12-03");
    await start();
    fireEvent.click(await screen.findByRole("button", { name: "Monthly" }));
    const row = () => screen.findByRole("button", { name: /^Windows/ });
    const says = (text: string) => waitFor(async () => expect(await row()).toHaveTextContent(text));
    await says("1 of 3");
    fireEvent.click(await row());
    await says("2 of 3");
    fireEvent.click(await row());
    await waitFor(async () => expect(await row()).not.toHaveTextContent("of 3"));
    await waitFor(() => expect(entries()).toHaveLength(4));
    fireEvent.click(await row());
    await waitFor(() => expect(entries().map((row) => row.id).sort()).toEqual(["dec", "nov"]));
  } finally {
    vi.useRealTimers();
  }
});

it("knows the time a task is planned for", () => {
  const task = (more: Partial<HomeTask>) => ({ id: "t", perPeriod: 3, ...more }) as HomeTask;
  const on = (...dates: string[]) => dates.map((date, i): Done => ({ id: `${i}`, taskId: "t", who: "me", date, covers: "day", amount: 1 }));
  const n = (more: Partial<HomeTask>, day: string, ...dates: string[]) => countOf(on(...dates), task(more), day).n;
  expect(n({ repeat: "daily" }, "2026-12-24", "2026-12-23", "2026-12-24")).toBe(1);
  expect(n({ repeat: "weekly" }, "2026-12-24", "2026-12-20", "2026-12-21", "2026-12-27", "2026-12-28")).toBe(2);
  expect(n({ repeat: "monthly", every: 2, starts: "2026-11-05" }, "2026-12-24", "2026-10-31", "2026-11-01", "2026-12-31", "2027-01-01")).toBe(2);
  expect(n({ repeat: "quarterly" }, "2026-12-24", "2026-09-30", "2026-10-01")).toBe(1);
  expect(n({ repeat: "twice-yearly" }, "2026-12-24", "2026-06-30", "2026-07-01")).toBe(1);
  // A day always has room for one more than was planned.
  expect(countOf(on("2026-12-01", "2026-12-02", "2026-12-03"), task({ repeat: "monthly" }), "2026-12-24").room).toBe(1);
});

it("gives a day of one person to both from paper, but never to the other person, and gives it back", async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-24T12:00") });
  try {
    did("x", "be", "2026-12-03", { person_id: "partner" });
    await start(true);
    await press(/^Bed/);
    const circles = within(await screen.findByRole("group", { name: "Bed" }));
    const tapDay = (day: number) => fireEvent.click(circles.getByRole("button", { name: `${day} Dec` }), { detail: 0 });
    const colours = (...all: [number, string][]) => waitFor(() => expect(all.map(([day]) => [day, [...circles.getByRole("button", { name: `${day} Dec` }).querySelectorAll("b")].map((half) => half.className).join(" ")])).toEqual(all));
    tapDay(4);
    await colours([3, "c-partner"], [4, "c-me"]);
    await nextPerson("Partner");
    tapDay(4);
    await colours([3, "c-partner"], [4, "c-me"]);
    // What was there before only goes after asking.
    fireEvent.click(circles.getByRole("button", { name: "3 Dec" }));
    await press("Cancel", await screen.findByRole("alertdialog"));
    await nextPerson("Both");
    tapDay(3);
    tapDay(4);
    await colours([3, "c-me c-partner"], [4, "c-me c-partner"]);
    tapDay(3);
    await colours([3, "c-partner"]);
    await waitFor(() => expect(entries().map((row) => [row.date, row.person_id]).sort()).toEqual([["2026-12-03", "partner"], ["2026-12-04", null]]));
    tapDay(3);
    await waitFor(() => expect(entries().map((row) => [row.date, row.person_id]).sort()).toEqual([["2026-12-03", null], ["2026-12-04", null]]));
  } finally {
    vi.useRealTimers();
  }
});

it("shows the same records, settings and colours to the partner", async () => {
  far.put("home_settings", { owner_id: ME, user_id: ME, prefs: { tracking: "phone" }, updated_at: "2026-12-01T08:00:00Z" });
  did("x", "be", today);
  source = { ...source, owner: "partner" };
  render(<DayScreen open={async () => source} />);
  await press("Home");
  await screen.findByRole("button", { name: "Bed, done by Partner" });
  await press("Dishes");
  await waitFor(() => expect(entries().at(-1)).toMatchObject({ task_id: "di", person_id: "partner", added_by: "partner", utc_offset: 0 - new Date().getTimezoneOffset() }));
  await track("paper");
  await waitFor(() => expect(far.rows("home_settings")).toMatchObject([{ owner_id: ME, prefs: { tracking: "paper" } }]));
});

it("says in words what the two changed differently", async () => {
  await start();
  const { update } = far.server;
  far.server.update = async (...given) => {
    far.server.update = update;
    put("be", { name: "Beds", sort_order: 1, updated_at: "2026-12-02T08:00:00Z" });
    return update(...given);
  };
  await source.store.save(ME, [{ table: "home_tasks", edit: { id: "be", name: "Make the bed" } }]);
  window.dispatchEvent(new Event("online"));
  await press(/needs your answer/);
  const question = await screen.findByRole("dialog", { name: "Needs your answer" });
  expect(within(question).getByRole("row", { name: "Name: Beds Name: Make the bed" })).toBeVisible();
  expect(question).not.toHaveTextContent("Group");
});

it("asks nothing about a partner when there is none", async () => {
  far.drop("partner_links", { id: "k", user_id: ME });
  await start();
  expect(screen.queryByRole("button", { name: /^Done by/ })).toBeNull();
  await press("Bed");
  await waitFor(() => expect(entries()).toMatchObject([{ person_id: ME }]));
});

it("finds an icon in the library, by its name or an everyday word", async () => {
  await start();
  await press("Edit our home");
  await press("Edit Bed");
  await press("Icon", screen.getByRole("dialog", { name: "Edit task" }));
  await press("All", screen.getByRole("dialog", { name: "Edit task" }));
  const library = screen.getByRole("dialog", { name: "Icons" });
  const find = within(library).getByLabelText("Search icons");
  fireEvent.change(find, { target: { value: "xyzxyz" } });
  expect(await within(library).findByText(/No icon for/, {}, { timeout: 5000 })).toBeVisible();
  fireEvent.change(find, { target: { value: "fridge" } });
  await within(library).findByRole("button", { name: "refrigerator" });
  fireEvent.change(find, { target: { value: "guitar" } });
  await press("guitar", library);
  await press("Save", screen.getByRole("dialog", { name: "Edit task" }));
  await waitFor(() => expect(far.rows("home_tasks").find((row) => row.id === "be")).toMatchObject({ icon: "lucide:guitar" }));
});

it("doesn't add what was already filled in from paper for that week, but can take it away", async () => {
  did("z", "ba", weekStart(today), { covers: "week" });
  await start();
  await press(/^Weekly/);
  await press(/^Bathroom, done by you.*from paper$/);
  await press("Cancel", await screen.findByRole("alertdialog"));
  expect(entries()).toHaveLength(1);
  await press(/^Bathroom, done by you/);
  await press("Take away", await screen.findByRole("alertdialog"));
  await waitFor(() => expect(entries()).toEqual([]));
});

it("says when a task that isn't done yet was last done, and never makes up a day", async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-24T12:00") });
  try {
    did("x", "be", "2026-12-20");
    did("y", "be", "2026-12-12");
    did("z", "ba", "2026-12-07", { covers: "week" });
    await start();
    await screen.findByRole("button", { name: "Bed, last Sun 20 Dec, 4 days ago, late" });
    // The days have a tap of their own, which shows the date and records nothing.
    const before = entries().length;
    expect(screen.getByRole("button", { name: "Sun 20 Dec, 4 days ago. Show dates" })).toHaveTextContent(/^4d$/);
    await press("Sun 20 Dec, 4 days ago. Show dates");
    expect(screen.getByRole("button", { name: "Sun 20 Dec, 4 days ago. Show days" })).toHaveTextContent(/^20 Dec$/);
    expect(entries()).toHaveLength(before);
    screen.getByRole("button", { name: "Dishes" });
    await press(/^Weekly/);
    screen.getByRole("button", { name: /^Bathroom, last 7\D+13 Dec, late$/ });
    await press(/^Bed/);
    const bed = await screen.findByRole("button", { name: "Bed, done by you" });
    expect(bed).toHaveTextContent("12:00");
    expect(within(bed.parentElement!).getByRole("button", { name: /^Today/ })).toHaveTextContent("24 Dec");
  } finally {
    vi.useRealTimers();
  }
});

it("stands every task below how often it comes, and says when it isn't for that day", async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-27T12:00") });
  try {
    put("we", { name: "Lunch box", repeat: "weekdays" });
    put("so", { name: "Plants", repeat: "daily", days: [1, 3] });
    did("x", "we", "2026-12-25");
    did("y", "so", "2026-12-22");
    await start();
    const below = async (heading: string) => within((await screen.findByRole("button", { name: heading })).closest("section")!);
    expect((await below("Weekdays")).getByRole("button", { name: /^Lunch box, not today/ })).toHaveTextContent("Not today");
    expect((await below("Daily")).queryByRole("button", { name: /Lunch box|Plants/ })).toBeNull();
    // Thursday was missed, which still counts on Sunday.
    (await below("Some days")).getByRole("button", { name: /^Plants.*late$/ });
    expect((await below("Some days")).getByRole("button", { name: /^Tue 22 Dec/ })).toHaveTextContent(/^5d$/);
  } finally {
    vi.useRealTimers();
  }
});

it("gives the hour a task was marked, and the end of its day when that was on a later one", () => {
  const one = (at?: string) => ({ id: "d", taskId: "t", who: "me" as const, date: "2026-12-28", covers: "day" as const, amount: 1, at });
  const at = (day: string, clock: string) => one(momentOf(day, clock));
  expect(markedAt([at("2026-12-28", "11:30"), at("2026-12-28", "18:05")])).toBe("18:05");
  // After midnight still belongs to the day before, until 3.
  expect(markedAt([at("2026-12-28", "01:15")])).toBe("01:15");
  expect([markedAt([at("2026-12-29", "09:00")]), markedAt([one()])]).toEqual(["23:59", ""]);
  // In Tokyo and New York the clock showed another hour, and sometimes another day, than on this phone.
  expect(markedAt([{ ...one("2026-12-28T11:00:00Z"), offset: 540 }])).toBe("20:00");
  expect(markedAt([{ ...one("2026-12-29T03:30:00Z"), offset: -300 }])).toBe("22:30");
  expect(markedAt([{ ...one("2026-12-28T17:30:00Z"), offset: 540 }])).toBe("02:30");
});

it("calls a task late once it has waited longer than planned", () => {
  const late = (repeat: Repeat, last: string, day: string, more: Partial<HomeTask> = {}, covers: Covers = "day") =>
    isLate({ id: "t", name: "Vacuum", category: "", shared: true, repeat, perPeriod: 1, sortOrder: 0, archived: false, ...more }, { id: "d", taskId: "t", who: "me", date: last, covers, amount: 1 }, day);
  // The last day it can wait, and the first on which it is late.
  const from = (repeat: Repeat, last: string, wait: string, first: string, more?: Partial<HomeTask>, covers?: Covers) => expect([late(repeat, last, wait, more, covers), late(repeat, last, first, more, covers)]).toEqual([false, true]);
  from("weekly", "2026-12-18", "2026-12-25", "2026-12-26");
  from("weekly", "2026-12-07", "2026-12-20", "2026-12-21", {}, "week");
  from("daily", "2026-12-23", "2026-12-24", "2026-12-25");
  // Days off don't count: from Friday to Monday, or from Monday to Thursday.
  from("weekdays", "2026-12-18", "2026-12-21", "2026-12-22");
  from("daily", "2026-12-21", "2026-12-24", "2026-12-25", { days: [0, 3] });
  // A routine of every day can miss one.
  from("daily", "2026-12-23", "2026-12-25", "2026-12-26", { shared: false });
  from("weekly", "2026-12-18", "2026-12-25", "2026-12-26", { shared: false });
  from("weekly", "2026-12-23", "2027-01-06", "2027-01-07", { every: 2 });
  from("daily", "2026-12-15", "2026-12-25", "2026-12-26", { every: 10 });
  from("monthly", "2027-01-31", "2027-02-28", "2027-03-01");
  from("quarterly", "2026-11-30", "2027-02-28", "2027-03-01");
  from("twice-yearly", "2026-06-10", "2026-12-10", "2026-12-11");
});

it("emails on the first day a task is overdue, and every week after that until it is done", () => {
  const task = { id: "t", name: "Mattress", repeat: "quarterly", perPeriod: 1, remindFrom: "2027-01-05" } as HomeTask;
  const done = (date: string): Done => ({ id: "d", taskId: "t", who: "both", date, covers: "day", amount: 1 });
  const next = (last: string | null, day: string, more: Partial<HomeTask> = {}) => nextEmail({ ...task, ...more }, last ? done(last) : undefined, day);
  expect(next("2027-01-10", "2027-01-11")).toBe("2027-04-11");
  expect(next("2027-01-10", "2027-04-11")).toBe("2027-04-11");
  expect(next("2027-01-10", "2027-04-12")).toBe("2027-04-18");
  expect(next("2027-01-10", "2027-04-19")).toBe("2027-04-25");
  expect(next("2027-01-10", "2027-08-08")).toBe("2027-08-08");
  expect(next("2027-08-07", "2027-08-08")).toBe("2027-11-08");
  expect(next("2026-12-18", "2026-12-19", { repeat: "weekly", remindFrom: "2026-12-19" })).toBe("2026-12-26");
  // Late already when it is turned on, and never recorded: from the first day it may.
  expect(next("2026-05-01", "2027-01-04")).toBe("2027-01-05");
  expect(next(null, "2027-01-04")).toBe("2027-01-05");
  expect(next("2027-01-10", "2027-01-11", { remindFrom: "" })).toBeNull();
  expect(next("2027-01-10", "2027-01-11", { repeat: "daily" })).toBeNull();
});

it("turns an email reminder on, and drops it with a task that becomes daily", async () => {
  await start();
  await press("Edit our home");
  await press("Add a home task");
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Toothbrush" } });
  expect(screen.queryByLabelText("Email when overdue")).toBeNull();
  fireEvent.change(screen.getByLabelText("How often"), { target: { value: "quarterly" } });
  fireEvent.click(screen.getByLabelText("Email when overdue"));
  expect(screen.getByLabelText("First email")).toHaveValue(addDays(today, 1));
  fireEvent.change(screen.getByLabelText("First email"), { target: { value: addDays(today, 8) } });
  expect(screen.getByLabelText("Time")).toHaveValue("09:00");
  fireEvent.change(screen.getByLabelText("Time"), { target: { value: "18:00" } });
  await press("Save");
  const stored = () => far.rows("home_tasks").find((row) => row.name === "Toothbrush");
  await waitFor(() => expect(stored()).toMatchObject({ remind_from: addDays(today, 8), remind_at: "18:00" }));
  await press("Edit Toothbrush");
  fireEvent.change(screen.getByLabelText("How often"), { target: { value: "daily" } });
  await press("Save");
  await waitFor(() => expect(stored()).toMatchObject({ repeat: "daily", remind_from: null }));
});

it("doesn't show the month totals of earlier as done on a day", async () => {
  did("x", "be", today, { date: null, covers: null, amount: 12 });
  await start();
  expect(await screen.findByRole("button", { name: "Bed" })).toHaveAttribute("aria-pressed", "false");
});

it("adds, changes and archives a task, and refuses the same name twice", async () => {
  await start();
  await press("Edit our home");
  await press("Add a home task");
  const added = screen.getByRole("dialog", { name: "New task" });
  fireEvent.change(within(added).getByLabelText("Name"), { target: { value: "bed" } });
  await press("Save", added);
  expect(within(added).getByRole("alert")).toHaveTextContent("It’s already in Daily.");
  fireEvent.change(within(added).getByLabelText("Name"), { target: { value: "Windows" } });
  fireEvent.change(within(added).getByLabelText("How often"), { target: { value: "quarterly" } });
  await press("Save", added);
  await waitFor(() => expect(far.rows("home_tasks").at(-1)).toMatchObject({ name: "Windows", repeat: "quarterly", is_shared: true, sort_order: 3 }));
  await press("Edit Bed");
  const opened = screen.getByRole("dialog", { name: "Edit task" });
  await press("Note", opened);
  fireEvent.change(within(opened).getByRole("textbox", { name: "Note" }), { target: { value: "and air it" } });
  fireEvent.click(within(opened).getByRole("switch", { name: "Print the note" }));
  await press("Save", opened);
  await waitFor(() => expect(far.rows("home_tasks").find((row) => row.id === "be")).toMatchObject({ name: "Bed", note: "and air it", print_note: false, category: "Kitchen" }));
  await press("Edit Bed");
  const again = screen.getByRole("dialog", { name: "Edit task" });
  expect(within(again).getByLabelText("Group")).toHaveValue("Kitchen");
  expect(within(again).queryByLabelText("Page")).toBeNull();
  await press("Back", again);
  await press("Archive Bed");
  await press("Archive", await screen.findByRole("alertdialog"));
  await waitFor(() => expect(far.rows("home_tasks").find((row) => row.id === "be")).toMatchObject({ is_archived: true }));
});

it("gives a task another frequency when it is moved below its heading, and a group another name in all its tasks", async () => {
  put("mo", { name: "Mop", category: "Hall", repeat: "weekly", sort_order: 3 });
  await start();
  await press("Edit our home");
  const edit = screen.getByRole("dialog", { name: "Edit our home" });
  const row = (id: string) => far.rows("home_tasks").find((one) => one.id === id);
  fireEvent.keyDown(await within(edit).findByRole("button", { name: "Move Mop" }), { key: "ArrowUp" });
  await waitFor(() => expect(row("mo")).toMatchObject({ repeat: "daily", category: "Hall" }));
  expect(row("ba")).toMatchObject({ repeat: "weekly" });
  // The name of another group puts the two together.
  put("la", { name: "Lamp", category: "Living room", sort_order: 4 });
  window.dispatchEvent(new Event("online"));
  await press("Edit group Living room", edit);
  const group = screen.getByRole("dialog", { name: "Edit group" });
  fireEvent.change(within(group).getByLabelText("Name"), { target: { value: "kitchen" } });
  expect(within(group).getByText(/Kitchen is there already/)).toBeVisible();
  await press("Save", group);
  await waitFor(() => expect(row("la")).toMatchObject({ category: "Kitchen" }));
});

it("takes the same name with another plan, and never minds an archived one", async () => {
  put("old", { name: "Bathroom", repeat: "weekly", sort_order: 3, is_archived: true, note: "as it was" });
  await start();
  await press("Edit our home");
  await press("Edit Bathroom");
  await press("Note", screen.getByRole("dialog", { name: "Edit task" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Note" }), { target: { value: "and the mirror" } });
  await press("Save");
  await waitFor(() => expect(far.rows("home_tasks").find((row) => row.id === "ba")).toMatchObject({ note: "and the mirror" }));
  expect(far.rows("home_tasks").find((row) => row.id === "old")).toMatchObject({ is_archived: true, note: "as it was" });
  await press("Add a home task");
  const added = screen.getByRole("dialog", { name: "New task" });
  fireEvent.change(within(added).getByLabelText("Name"), { target: { value: "Bathroom" } });
  fireEvent.change(within(added).getByLabelText("How often"), { target: { value: "weekly" } });
  await press("Save", added);
  expect(within(added).getByRole("alert")).toHaveTextContent("It’s already in Weekly.");
  fireEvent.change(within(added).getByLabelText("How often"), { target: { value: "other" } });
  expect(within(added).queryByRole("alert")).toBeNull();
  await press("Save", added);
  await waitFor(() => expect(far.rows("home_tasks").at(-1)).toMatchObject({ name: "Bathroom", repeat: "weekly", every: 2 }));
  // Back again it would stand there twice.
  await press("Bring back Bathroom");
  expect(await screen.findByText("Bathroom is in Weekly already.")).toBeVisible();
  expect(far.rows("home_tasks").find((row) => row.id === "old")).toMatchObject({ is_archived: true });
});

it("plans a task of some days on all five once it is for working days", async () => {
  put("be", { name: "Bed", sort_order: 1, days: [0, 2] });
  await start();
  await press("Edit our home");
  await press("Edit Bed");
  fireEvent.change(await screen.findByLabelText("How often"), { target: { value: "weekdays" } });
  await press("Save");
  await waitFor(() => expect(far.rows("home_tasks").find((row) => row.id === "be")).toMatchObject({ repeat: "weekdays", days: [] }));
});

it("takes a frequency of one's own, and which week it starts", async () => {
  await start();
  await press("Edit our home");
  await press("Add a home task");
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Sheets" } });
  fireEvent.change(screen.getByLabelText("How often"), { target: { value: "other" } });
  fireEvent.change(screen.getByLabelText("Every how many"), { target: { value: "3" } });
  fireEvent.change(screen.getByLabelText("Days, weeks or months"), { target: { value: "weekly" } });
  const starting = screen.getByLabelText("Starting") as HTMLSelectElement;
  expect(starting.options).toHaveLength(3);
  fireEvent.change(starting, { target: { value: starting.options[1].value } });
  expect(starting.value).toBe(addDays(weekStart(today), 7));
  await press("Save");
  await waitFor(() => expect(far.rows("home_tasks").find((row) => row.name === "Sheets")).toMatchObject({ repeat: "weekly", every: 3, starts_on: addDays(weekStart(today), 7) }));
});

it("sorts one frequency by itself, and takes it back", async () => {
  await start();
  await press("Edit our home");
  const daily = await screen.findByRole("region", { name: "Daily" });
  const order = () => ["di", "be", "ba"].map((id) => far.rows("home_tasks").find((row) => row.id === id)!.sort_order);
  await press("Sort A–Z", daily);
  await waitFor(() => expect(order()).toEqual([1, 0, 2]));
  await press("Undo", daily);
  await waitFor(() => expect(order()).toEqual([0, 1, 2]));
});

it("switches to paper and back without losing anything", async () => {
  did("x", "be", today);
  await start();
  await track("paper");
  await screen.findByRole("button", { name: "All of Bed" });
  await track("phone");
  await screen.findByRole("button", { name: "Bed, done by you" });
  expect(entries()).toHaveLength(1);
});

it("fills in a month from paper with one tap a task, leaves out what is taken out, and saves every tap", async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-24T12:00") });
  try {
    did("x", "be", "2026-12-03", { person_id: "partner" });
    await start(true);
    const days = (text: string) => waitFor(() => expect(screen.getByRole("button", { name: /^Bed/ })).toHaveTextContent(text));
    await press("All of Bed");
    await days("24 days");
    expect(screen.getByRole("button", { name: "All of Bed" })).toHaveAttribute("aria-pressed", "true");
    await press("All of Bed");
    await days("1 day");
    await press("All of Bed");
    await days("24 days");
    await press(/^Bed/);
    const circles = within(await screen.findByRole("group", { name: "Bed" }));
    // What was there before only goes after asking.
    fireEvent.click(circles.getByRole("button", { name: "3 Dec" }));
    await press("Cancel", await screen.findByRole("alertdialog"));
    expect(circles.getByRole("button", { name: "25 Dec" })).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(circles.getByRole("button", { name: "10 Dec" }), { detail: 0 });
    await press("Weekly");
    await press("All of Bathroom");
    await press("All of Dishes");
    await press(/^Dishes/);
    const dishes = within(await screen.findByRole("group", { name: "Dishes" }));
    fireEvent.click(await dishes.findByRole("button", { name: "1 Dec, 1 of 2" }), { detail: 0 });
    fireEvent.click(await dishes.findByRole("button", { name: "2 Dec, 1 of 2" }), { detail: 0 });
    fireEvent.click(await dishes.findByRole("button", { name: "2 Dec, 2 of 2" }), { detail: 0 });
    // Once the last tap shows, all are stored on the phone. They are sent one by one, however long that takes.
    await dishes.findByRole("button", { name: "2 Dec" });
    while ((await source.store.waiting(ME)).length) await new Promise((later) => setTimeout(later, 20));
    // 24 days, without the one there was, the one taken out, and with the weeks of 7, 14 and 21 December.
    expect(entries()).toHaveLength(1 + 22 + 3 + 23);
    expect(entries().filter((row) => row.task_id === "be" && row.date === "2026-12-03")).toMatchObject([{ person_id: "partner" }]);
    expect(entries().some((row) => row.task_id === "be" && row.date === "2026-12-10")).toBe(false);
    expect(entries().filter((row) => row.task_id === "ba").map((row) => [row.date, row.covers])).toEqual([["2026-12-07", "week"], ["2026-12-14", "week"], ["2026-12-21", "week"]]);
    expect(entries().filter((row) => row.task_id === "di").map((row) => row.amount).sort()).toEqual([...Array(22).fill(1), 2]);
  } finally {
    vi.useRealTimers();
  }
});

it("puts every month in one season, also before the sheets were used", () => {
  expect(["2026-08-31", "2026-09-01", "2026-11-30", "2026-12-01", "2027-02-28", "2027-03-01"].map((day) => startOf("quarter", day, "2026-12-14"))).toEqual(["2026-06-01", "2026-09-01", "2026-09-01", "2026-12-01", "2026-12-01", "2027-03-01"]);
  expect(["2025-12-31", "2026-02-01", "2026-12-31"].map((day) => startOf("quarter", day))).toEqual(["2025-10-01", "2026-01-01", "2026-10-01"]);
  const comes = (start: string) => comesIn({ repeat: "twice-yearly" } as HomeTask, start, "2026-12-14");
  expect(["2026-06-01", "2026-09-01", "2026-12-01", "2027-03-01"].map(comes)).toEqual([true, false, true, false]);
});

it("marks a season from paper on its row, gives it to the other one, and takes it back", async () => {
  put("Mattress", { repeat: "quarterly" });
  await start(true);
  await press("Every 3 months");
  const box = () => within(screen.getByRole("group", { name: "Mattress" })).getByRole("button", { name: /^season from/ });
  fireEvent.click(box(), { detail: 0 });
  await waitFor(() => expect(entries()).toMatchObject([{ task_id: "Mattress", covers: "quarter", person_id: ME }]));
  await waitFor(() => expect(box()).toHaveAttribute("aria-pressed", "true"));
  // Marked for the wrong person: a tap for the other one gives it to them.
  await press("Done by You");
  fireEvent.click(box(), { detail: 0 });
  await waitFor(() => expect(entries()).toMatchObject([{ person_id: "partner" }]));
  await press("All of Mattress");
  await waitFor(() => expect(entries()).toHaveLength(0));
  // A finger that scrolls the page from a box marks nothing, and one that lifts does.
  document.elementFromPoint = () => box();
  fireEvent.pointerDown(box());
  fireEvent.pointerCancel(box());
  fireEvent.pointerDown(box());
  expect(box()).toHaveAttribute("aria-pressed", "false");
  fireEvent.pointerUp(box());
  await waitFor(() => expect(entries()).toMatchObject([{ person_id: "partner" }]));
  Reflect.deleteProperty(document, "elementFromPoint");
});

it("has the same groups on paper, on the card and in Edit", async () => {
  for (const n of [4, 5]) put(`x${n}`, { name: `Extra ${n}`, category: "Garden", sort_order: 2 + n });
  await start();
  const headings = () => screen.getAllByRole("heading", { level: 4 }).map((one) => one.textContent);
  await screen.findByRole("heading", { level: 4, name: "Garden" });
  const card = headings();
  await press("Edit our home");
  const edit = screen.getByRole("dialog", { name: "Edit our home" });
  await waitFor(() => expect(within(edit).getAllByRole("heading", { level: 4 }).map((one) => within(one).getAllByRole("button")[0].textContent)).toEqual(card));
  await press("Done", edit);
  await press("Garden");
  await track("paper");
  await screen.findByRole("button", { name: "All of Bed" });
  expect(headings()).toEqual(card);
  expect(screen.queryByRole("button", { name: "All of Extra 5" })).toBeNull();
  await press("Garden");
  await screen.findByRole("button", { name: "All of Extra 5" });
});

it("gives a printed page an icon and empty rows, and takes them back", async () => {
  await start(true);
  await press("Edit our home");
  await press("Printed pages");
  await press(/^Daily home tasks/);
  const sheet = await screen.findByRole("dialog", { name: "Daily home tasks" });
  fireEvent.change(within(sheet).getByLabelText("Empty rows"), { target: { value: "2" } });
  await waitFor(() => expect(far.rows("home_sheet_pages")).toMatchObject([{ owner_id: ME, kind: "daily", name: "Daily home tasks", icon: null, write_in: 2 }]));
  await press("Icon", sheet);
  await press("utensils", sheet);
  await waitFor(() => expect(far.rows("home_sheet_pages")).toMatchObject([{ icon: "lucide:utensils", write_in: 2 }]));
  await press("utensils", sheet);
  await waitFor(() => expect(far.rows("home_sheet_pages")).toMatchObject([{ icon: null, write_in: 2 }]));
  await press("Back", sheet);
  await screen.findByRole("button", { name: "Daily home tasks2 empty rows" });
});

it("fills in an earlier month from paper, picked at the top", async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-24T12:00") });
  try {
    await start(true);
    fireEvent.change(await screen.findByRole("combobox", { name: "Month" }), { target: { value: "2026-11" } });
    await press("All of Bed");
    await waitFor(() => expect(entries()).toHaveLength(30), { timeout: 3000 });
    expect(entries().every((row) => row.task_id === "be" && String(row.date).startsWith("2026-11"))).toBe(true);
  } finally {
    vi.useRealTimers();
  }
});

it("takes back what was filled in on paper, also after a look at Diary, and never what was there before", async () => {
  did("x", "be", `${today.slice(0, 7)}-01`, { person_id: "partner" });
  await start(true);
  await press("All of Bed");
  await waitFor(() => expect(entries()).toHaveLength(Number(today.slice(8))));
  await press("Diary");
  await press("Home");
  await press("All of Bed");
  await waitFor(() => expect(entries()).toMatchObject([{ id: "x", person_id: "partner" }]));
});

it("fills in the month of the chosen day", async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-24T12:00") });
  try {
    await start(true);
    await press(/^Calendar, /);
    fireEvent.change(within(await screen.findByRole("dialog")).getByLabelText("Month"), { target: { value: "2026-11" } });
    await press(/^10 Nov/);
    await press("All of Bed");
    await waitFor(() => expect(entries()).toHaveLength(30));
    expect(entries().every((row) => String(row.date).startsWith("2026-11"))).toBe(true);
  } finally {
    vi.useRealTimers();
  }
});

it("keeps a group open that was opened, also after another place", async () => {
  await start();
  await press("Weekly");
  await press("Diary");
  await press("Home");
  expect(await screen.findByRole("button", { name: "Weekly" })).toHaveAttribute("aria-expanded", "true");
});

it("shows in the calendar on Home how many each of the two did", async () => {
  did("a", "be", `${today.slice(0, 7)}-01`);
  did("b", "di", `${today.slice(0, 7)}-01`, { person_id: null, amount: 2 });
  await start();
  await press(/^Calendar, /);
  const day = await screen.findByRole("button", { name: /^1 \w+, You 3, Partner 2$/ });
  expect([...day.querySelectorAll("b")].map((part) => part.textContent)).toEqual(["3", "2"]);
});

it("opens its trends, and Back leads to Home again", async () => {
  const lastWeek = addDays(weekStart(today), -3);
  did("a", "be", lastWeek);
  did("b", "di", lastWeek, { person_id: "partner" });
  await start();
  await press("Our home trends");
  await screen.findByText(/^2 times recorded/);
  expect(screen.getByRole("img", { name: "You 0, Partner 1" })).toBeVisible();
  await waitFor(() => expect(window.history.state?.layer).toBeTruthy());
  window.history.back();
  await screen.findByRole("button", { name: "Edit our home" });
});

it("gives each their own half of a box, a pale one for whoever did less, and a time together to both", () => {
  const looks = { me: "me", partner: "partner", both: "both" } as const;
  expect(sidesOf(eachOf(["me", "partner", "partner"]), looks)).toEqual([{ who: "me", n: 1, tone: "c-me less" }, { who: "partner", n: 2, tone: "c-partner" }]);
  expect(sidesOf(eachOf(["both"]), looks).map(({ n, tone }) => [n, tone])).toEqual([[1, "c-me"], [1, "c-partner"]]);
});

/** Two routines beside the home tasks, on Diary. */
const startRoutines = async () => {
  put("re", { name: "Read", is_shared: false });
  put("vi", { name: "Vitamin D", is_shared: false, print_only: true });
  render(<DayScreen open={async () => source} />);
  return screen.findByRole("region", { name: "Routines" });
};

it("keeps routines on Diary and home tasks on Home, each with its own choice of paper or phone", async () => {
  const card = await startRoutines();
  expect(within(card).queryByRole("button", { name: "Bed" })).toBeNull();
  expect(within(card).queryByRole("button", { name: "Vitamin D" })).toBeNull();
  expect(within(card).queryByRole("button", { name: /^Done by/ })).toBeNull();
  await press("Read", card);
  await waitFor(() => expect(entries()).toMatchObject([{ task_id: "re", person_id: ME, date: today, covers: "day", amount: 1 }]));
  await press("Read, done by you", card);
  await waitFor(() => expect(entries()).toEqual([]));

  expect(within(card).queryByRole("button", { name: "Print the sheets" })).toBeNull();
  await press("Edit routines");
  fireEvent.click(await screen.findByRole("switch", { name: "Track on paper" }));
  expect(await within(card).findByRole("button", { name: "Print the sheets", hidden: true })).toBeInTheDocument();
  await press("Add a routine");
  const added = screen.getByRole("dialog", { name: "New routine" });
  fireEvent.change(within(added).getByLabelText("Name"), { target: { value: "Long walk" } });
  fireEvent.change(within(added).getByLabelText("How often"), { target: { value: "weekly" } });
  // The emails go to both people.
  expect(within(added).queryByLabelText("Email when overdue")).toBeNull();
  await press("Save", added);
  await waitFor(() => expect(far.rows("home_tasks").at(-1)).toMatchObject({ name: "Long walk", is_shared: false }));
  await press("Done");
  await press("All of Read", card);
  await waitFor(() => expect(entries().length).toBeGreaterThan(0));
  expect(entries().every((row) => row.task_id === "re" && row.person_id === ME)).toBe(true);

  await press("Home");
  await screen.findByRole("button", { name: "Bed" });
  expect(screen.queryByRole("button", { name: /Read/ })).toBeNull();
  expect(far.rows("home_settings")).toEqual([]);
});

it("goes back to the month on paper of the day that is chosen again", async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-24T12:00") });
  try {
    far.put("user_preferences", { user_id: ME, prefs: { routines: { tracking: "paper" } }, updated_at: "2026-12-01T08:00:00Z" });
    const card = await startRoutines();
    const month = () => within(card).findByRole("combobox", { name: "Month" });
    fireEvent.change(await month(), { target: { value: "2026-11" } });
    await press("Routines calendar");
    await press(/^24 Dec/, await screen.findByRole("dialog"));
    await waitFor(async () => expect(await month()).toHaveValue("2026-12"));
  } finally {
    vi.useRealTimers();
  }
});

it("brings an earlier habit over once, with its days, and leaves the habit as it is", async () => {
  const log = (id: string, item_id: string, date: string, value: number | null = 1) => far.put("habit_logs", { id, user_id: ME, item_id, date, value, updated_at: "2026-09-01T08:00:00Z" });
  const habit = (id: string, name: string) => far.put("habit_items", { id, user_id: ME, name, category_id: "c", is_archived: false, updated_at: "2026-09-01T08:00:00Z" });
  habit("h1", "Stretch");
  habit("h2", "read");
  habit("h3", "Sleep");
  // Twice on one day, and one that says it wasn't done.
  log("a", "h1", "2026-09-01");
  log("b", "h1", "2026-09-01");
  log("c", "h1", "2026-09-02", null);
  log("d", "h1", "2026-09-03", 0);
  log("e", "h2", "2026-09-01");
  log("f", "h2", "2026-09-02");
  log("g", "h3", "2026-09-01", 420);
  did("x", "re", "2026-09-02");
  await startRoutines();
  await press("Edit routines");
  const habits = far.rows("habit_logs");
  const list = (await screen.findByRole("button", { name: "Your earlier habits" })).closest("section")!;
  expect(list).toHaveTextContent("read2 days");
  expect(list).toHaveTextContent("Stretch2 days");
  expect(list).not.toHaveTextContent("Sleep");
  for (const left of [1, 0]) {
    const [add] = within(list).getAllByRole("button", { name: /^Add / });
    fireEvent.click(add);
    fireEvent.click(add);
    await waitFor(() => expect(screen.queryAllByRole("button", { name: /^Add (read|Stretch)$/ })).toHaveLength(left));
  }
  await waitFor(() =>
    expect(entries().map((row) => [row.id, row.task_id, row.date]).sort()).toEqual([
      ["a", "h1", "2026-09-01"],
      ["c", "h1", "2026-09-02"],
      ["e", "re", "2026-09-01"],
      ["x", "re", "2026-09-02"],
    ]),
  );
  expect(far.rows("home_tasks").filter((row) => row.is_shared === false).map((row) => row.name)).toEqual(["Read", "Vitamin D", "Stretch"]);
  expect(far.rows("habit_logs")).toEqual(habits);
});

/** Two supplements beside a routine and the home tasks, on Diary. */
const startSupplements = async (prefs?: Row) => {
  if (prefs) far.put("user_preferences", { user_id: ME, prefs, updated_at: "2026-12-01T08:00:00Z" });
  put("re", { name: "Read", is_shared: false });
  put("zi", { name: "Zinc", is_shared: false, is_supplement: true, category: "Night", per_period: 2 });
  put("om", { name: "Omega-3", is_shared: false, is_supplement: true, category: "Morning", sort_order: 1 });
  render(<DayScreen open={async () => source} />);
  return screen.findByRole("region", { name: "Supplements" });
};

it("counts the planned doses of a supplement one by one, and then clears the day", async () => {
  const card = await startSupplements();
  // As the day goes, not from A to Z, and apart from the routines.
  expect(within(card).getAllByRole("button", { name: /^(Morning|Night)$/ }).map((heading) => heading.textContent)).toEqual(["Morning", "Night"]);
  expect(within(card).queryByRole("button", { name: "Read" })).toBeNull();
  expect(within(screen.getByRole("region", { name: "Routines" })).queryByRole("button", { name: "Zinc" })).toBeNull();

  /** Its row, below the boxes of the week. */
  const zinc = () => within(card).getAllByRole("button", { name: /^Zinc/ }).at(-1)!;
  fireEvent.click(zinc());
  await waitFor(() => expect(zinc()).toHaveTextContent("1 of 2"));
  fireEvent.click(zinc());
  await waitFor(() => expect(entries()).toHaveLength(2));
  expect(zinc()).not.toHaveTextContent("of 2");
  expect(entries().every((row) => row.task_id === "zi" && row.person_id === ME && row.date === today && row.covers === "day" && row.amount === 1)).toBe(true);
  expect(zinc()).not.toHaveTextContent("times");
  fireEvent.click(zinc());
  await waitFor(() => expect(entries()).toEqual([]));
});

it("takes a dose recorded above what is planned away first, by itself", async () => {
  for (const n of [1, 2]) did(`o${n}`, "om", today, { created_at: `${today}T0${n + 7}:00:00Z` });
  const card = await startSupplements();
  const omega = () => within(card).getAllByRole("button", { name: /^Omega-3/ }).at(-1)!;
  await waitFor(() => expect(omega()).toHaveTextContent("2 times"));
  expect(within(card).getByRole("button", { name: "Omega-3, 2 times" })).toHaveTextContent("2×");
  fireEvent.click(omega());
  await waitFor(() => expect(entries().map(({ id }) => id)).toEqual(["o1"]));
});

it("keeps a supplement that is only in the app off the paper, and lets it be tapped there", async () => {
  const card = await startSupplements({ supplements: { tracking: "paper" } });
  await within(card).findByRole("button", { name: "All of Zinc" });
  await press("Edit supplements");
  await press("Edit Omega-3", await screen.findByRole("dialog"));
  const form = await screen.findByRole("dialog", { name: "Edit supplement" });
  fireEvent.change(within(form).getByRole("combobox", { name: "Group" }), { target: { value: "Afternoon" } });
  fireEvent.click(within(form).getByRole("switch", { name: "On paper" }));
  await press("Save", form);
  await waitFor(() => expect(far.rows("user_preferences")[0].prefs).toEqual({ supplements: { tracking: "paper", appOnly: { om: true } } }));
  expect(far.rows("home_tasks").find((row) => row.id === "om")).toMatchObject({ category: "Afternoon", is_shared: false });
  await press("Done");
  await waitFor(() => expect(within(card).queryByRole("button", { name: "All of Omega-3" })).toBeNull());
  await press("Omega-3", card);
  await waitFor(() => expect(entries()).toMatchObject([{ task_id: "om", date: today }]));
  expect(within(card).getByRole("button", { name: "All of Zinc" })).toBeEnabled();
});

it("moves a supplement to another part of the day, and how often it is taken stays", () => {
  const [zinc, omega] = tasksFrom([
    { id: "zi", name: "Zinc", is_shared: false, is_supplement: true, category: "Night", repeat: "weekly", sort_order: 0 },
    { id: "om", name: "Omega-3", is_shared: false, is_supplement: true, category: "", repeat: "daily", sort_order: 1 },
  ], "supplements");
  expect([zinc.category, omega.category]).toEqual(["Night", "Daily"]);
  expect(moveTask([zinc, omega], "zi", "Daily", undefined, ["zi", "om"])).toEqual([{ table: "home_tasks", edit: { id: "zi", category: "Daily", page: "", section: "" } }]);
});
