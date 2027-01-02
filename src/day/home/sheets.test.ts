import { describe, expect, it } from "vitest";
import { dayColumns, hasCircle, kindSpan, lowerFirst, monthColumns, paperPages, sheetPages, splitPage, weekBlocks, weekColumns, yearBlock } from "./sheets";
import { normalisePath } from "./sheetsPdf";
import { changeTask, homePage, moveTask, partsOf, renameGroup, routinePage, setHomePage, setRoutinePage, tasksFrom, type HomeTask } from "./home";

let n = 0;
function task(over: Partial<HomeTask> = {}): HomeTask {
  n += 1;
  return { id: `t${n}`, name: `Task ${n}`, category: "Kitchen", shared: true, repeat: "daily", perPeriod: 1, sortOrder: n, archived: false, ...over };
}

const none = () => false;

describe("sheetPages", () => {
  it("makes one page for each frequency, with the groups on it", () => {
    const pages = sheetPages([
      task({ category: "Morning", shared: false }),
      task({ category: "Night", shared: false }),
      task({ category: "Morning", shared: false }),
      task({ category: "Bathroom", repeat: "weekly" }),
      task({ category: "Bathroom", archived: true }),
      task({ category: "Morning", shared: false, supplement: true }),
    ]);
    expect(pages.map((p) => p.name)).toEqual(["Daily routines", "Daily supplements", "Weekly home tasks"]);
    expect(pages[0].sections.map((s) => [s.band, s.rows.length])).toEqual([
      ["Morning", 2],
      ["Night", 1],
    ]);
  });

  it("makes one group of a name, whatever its capitals", () => {
    const row = (id: string, category: string) => ({ id, name: id, category, is_shared: true, repeat: "daily", sort_order: Number(id) });
    const pages = (...rows: ReturnType<typeof row>[]) => sheetPages(tasksFrom(rows)).flatMap(({ sections }) => sections.map(({ band, rows }) => [band, rows.length]));
    expect(pages(row("1", "kitchen"), row("2", "Kitchen "), row("3", "Kitchen"), row("4", "Kitchen"))).toEqual([["Kitchen", 4]]);
    expect(pages(row("1", "Kitchen"), row("2", "kitchen"), row("3", "Bathroom"))).toEqual([["Kitchen", 2], ["Bathroom", 1]]);
  });

  it("leaves a note that is only for the app off the paper", () => {
    const [{ sections }] = sheetPages([task({ note: "Blue cloth" }), task({ note: "Blue cloth", noteInApp: true })]);
    expect(sections[0].rows.map((row) => row.note)).toEqual(["Blue cloth", ""]);
  });

  it("reads the group of a task also from where it stood before", () => {
    const row = { id: "a", name: "A", category: "My routines", section: "Evening", repeat: "daily", is_shared: false };
    const [routine] = tasksFrom([row], "routines");
    expect(routine.category).toBe("Evening");
    expect(changeTask(routine, { ...routine, category: "Night" })).toEqual([{ table: "home_tasks", edit: { id: "a", category: "Night", page: "", section: "" } }]);
    expect(tasksFrom([{ ...row, is_shared: true }])[0].category).toBe("My routines");
  });

  it("keeps a task in the group of the page it was given", () => {
    const row = { id: "a", name: "A", category: "Kitchen", page: "Evening", repeat: "daily", is_shared: true };
    const [old] = tasksFrom([row]);
    expect(old.category).toBe("Evening");
    const [change] = changeTask(old, { ...old, category: "" });
    expect(tasksFrom([{ ...row, ...("edit" in change ? change.edit : {}) }])[0].category).toBe("");
  });

  it("saves only what was changed about a task, so the other person's changes stay", () => {
    const [old] = tasksFrom([{ id: "a", name: "A", category: "Kitchen", note: "Blue cloth", repeat: "daily", is_shared: true }]);
    expect(changeTask(old, { ...old, name: "B" })).toEqual([{ table: "home_tasks", edit: { id: "a", name: "B" } }]);
    expect(changeTask(old, { ...old })).toEqual([]);
  });

  it("never leaves chosen days on a task that isn't of every day, also when they were added while it was open", () => {
    const [opened] = tasksFrom([{ id: "a", name: "A", category: "", repeat: "daily", days: [], is_shared: true }]);
    for (const other of [{ repeat: "weekdays" }, { repeat: "weekly" }, { every: 2, starts: "2027-01-01" }] as Partial<HomeTask>[])
      expect(changeTask(opened, { ...opened, ...other })).toMatchObject([{ edit: { days: [] } }]);
    expect(changeTask(opened, { ...opened, days: [0, 2] })).toEqual([{ table: "home_tasks", edit: { id: "a", days: [0, 2] } }]);
  });

  it("lists daily pages first, then weekly, monthly and seasonal", () => {
    const pages = sheetPages([task({ repeat: "quarterly", category: "S" }), task({ repeat: "monthly", category: "M" }), task({ repeat: "weekdays", category: "D" })]);
    expect(pages.map((p) => p.kind)).toEqual(["daily", "monthly", "seasonal"]);
  });
});

describe("groups", () => {
  const home = (id: string, more = {}) => ({ id, name: id, category: "Kitchen", repeat: "daily", is_shared: true, sort_order: Number(id) - 1, ...more });
  const edits = (changes: ReturnType<typeof moveTask>) => changes?.map((change) => ("edit" in change ? change.edit : {}));
  it("stand from A to Z or in an order of one's own, and what has none stands last", () => {
    const tasks = tasksFrom([home("1", { category: "" }), home("2"), home("3", { category: "Bathroom" })]);
    const names = (preferences?: object) => partsOf(tasks, "home", preferences as never).map(({ name }) => name);
    expect(names()).toEqual(["Bathroom", "Kitchen", "Other"]);
    expect(names({ prefs: { orders: { "home own groups": ["Kitchen", "Bathroom"] } } })).toEqual(["Kitchen", "Bathroom", "Other"]);
  });
  it("changes only how often a task comes, or only its group, when it is moved, and never guesses its days", () => {
    const tasks = tasksFrom([home("1"), home("2", { repeat: "weekly", every: 2, starts_on: "2027-01-04", category: "Bathroom" })]);
    const [daily] = edits(moveTask(tasks, "2", "Daily", "Kitchen", ["2"]))!;
    expect(daily).toMatchObject({ id: "2", repeat: "daily", every: 1, starts_on: null });
    expect(daily).not.toHaveProperty("category");
    expect(moveTask(tasks, "2", "Some days", undefined, ["2"])).toBeNull();
    expect(edits(moveTask(tasks, "2", "Weekly", "Kitchen", ["2"]))).toEqual([{ id: "2", category: "Kitchen", page: "", section: "" }]);
  });
  it("gets another name in all its tasks, archived ones too, and joins one that is there", () => {
    const tasks = tasksFrom([home("1"), home("2", { category: "Cellar", is_archived: true }), home("3", { category: "Cellar" })]);
    expect(renameGroup(tasks, "home", undefined, "Cellar", "kitchen").map((change) => "edit" in change && [change.edit.id, change.edit.category])).toEqual([["2", "Kitchen"], ["3", "Kitchen"]]);
  });
});

describe("splitPage", () => {
  it("moves a whole section to the next paper page when it doesn't fit", () => {
    const rows = (k: number, category: string) => Array.from({ length: k }, () => task({ category }));
    const [page] = sheetPages([...rows(8, "A"), ...rows(6, "B")]);
    const parts = splitPage(page);
    expect(parts.map((p) => p.map((s) => [s.band, s.rows.length]))).toEqual([[["A", 8]], [["B", 6]]]);
  });
});

describe("what a page has of its own", () => {
  const kitchen = { key: "daily/Kitchen", kind: "daily", name: "Kitchen" } as const;
  const nothing = { icon: null, empty: 0 };
  const row = (id: string, more = {}) => ({ id, kind: "daily", name: "Kitchen", icon: null, write_in: 0, updated_at: "2026-12-20T10:00:00Z", ...more });
  it("takes that of the home from the shared rows, the newest when both made one, and keeps the rest of it", () => {
    const rows = [row("a", { icon: "lucide:sun" }), row("b", { icon: "lucide:moon", write_in: 2, updated_at: "2026-12-20T11:00:00+00:00" }), row("c", { kind: "weekly", write_in: 4 })];
    expect(homePage(rows, kitchen)).toEqual({ icon: "lucide:moon", empty: 2 });
    expect(homePage(rows, { kind: "monthly", name: "Kitchen" })).toEqual(nothing);
    expect(setHomePage(rows, { me: "me" }, kitchen, { empty: 0 })).toEqual({ table: "home_sheet_pages", edit: { id: "b", write_in: 0 } });
    expect(setHomePage([], { me: "me" }, kitchen, { icon: "lucide:sun" })).toMatchObject({ row: { owner_id: "me", kind: "daily", name: "Kitchen", icon: "lucide:sun", write_in: 0 } });
  });
  it("takes that of a routine from the person's settings, and keeps everything else there", () => {
    const other = { icon: "lucide:pill", writeIn: 2 };
    const preferences = { prefs: { orders: {}, homeSheets: { country: "PL", started: "2026-12-14", pages: { "daily/kitchen": { icon: "lucide:sun", writeIn: 1 }, "daily/Pills": other } } } };
    expect(routinePage(preferences, kitchen)).toEqual({ icon: "lucide:sun", empty: 1 });
    expect(routinePage(undefined, kitchen)).toEqual(nothing);
    expect(setRoutinePage(preferences, kitchen, { icon: null })).toMatchObject({ row: { prefs: { orders: {}, homeSheets: { country: "PL", started: "2026-12-14", pages: { "daily/kitchen": { icon: null, writeIn: 1 }, "daily/Pills": other } } } } });
  });
  it("ends the last paper of a page with its empty rows, never alone and never past the edge", () => {
    const papers = (sizes: number[], empty: number, perPeriod = 1) =>
      paperPages(sheetPages(sizes.flatMap((n, i) => Array.from({ length: n }, () => task({ category: `S${i}`, perPeriod }))), () => ({ empty })), "2027-01-01", { started: "2026-12-14", fromHalf: true }).map((paper) => [paper.part.map(({ band, rows }) => `${band} ${rows.length}`).join(", "), paper.empty]);
    expect(papers([3], 2)).toEqual([["S0 3", 2]]);
    expect(papers([6, 5], 2)).toEqual([["S0 6", 0], ["S1 5", 2]]);
    expect(papers([13], 2)).toEqual([["S0 11", 0], ["S0 2", 2]]);
    expect(papers([2], 4, 9)).toEqual([["S0 1", 0], ["S0 1", 4]]);
  });
});

describe("hasCircle", () => {
  const [mon, , , , , sat] = dayColumns(["2027-01-04", "2027-01-05", "2027-01-06", "2027-01-07", "2027-01-08", "2027-01-09"]);
  it("crosses out days a task isn't on", () => {
    const t = task({ days: [0, 2, 4] });
    expect(hasCircle(t, mon, 0, none)).toBe(true);
    expect(hasCircle(t, sat, 5, none)).toBe(false);
  });
  it("crosses out weekends on workday tasks, and bank holidays on every daily one", () => {
    const t = task({ repeat: "weekdays" });
    const holiday = (d: string) => d === "2027-01-04";
    expect(hasCircle(t, sat, 5, none)).toBe(false);
    expect(hasCircle(t, mon, 0, holiday)).toBe(false);
    expect(hasCircle(t, mon, 0, none)).toBe(true);
    expect(hasCircle(task({}), mon, 0, holiday)).toBe(false);
    expect(hasCircle(task({ repeat: "weekly" }), weekColumns("2027-01-04")[0], 0, holiday)).toBe(true);
  });
  it("crosses out the weeks, days and months between, before the first one too", () => {
    const circles = (over: Partial<HomeTask>, cols: ReturnType<typeof dayColumns>) => cols.map((c, i) => (hasCircle(task(over), c, i, none) ? "o" : "x")).join("");
    expect(circles({ repeat: "weekly", every: 2, starts: "2027-01-06" }, weekColumns("2026-12-14")).slice(0, 6)).toBe("xoxoxo");
    expect(circles({ every: 3, starts: "2027-01-02" }, dayColumns(["2027-01-01", "2027-01-02", "2027-01-03", "2027-01-04", "2027-01-05"]))).toBe("xoxxo");
    expect(circles({ repeat: "monthly", every: 2, starts: "2027-01-01" }, monthColumns("2026-12-01", 1, 4))).toBe("xoxo");
  });
  it("keeps every other quarter for twice-yearly tasks", () => {
    const cols = monthColumns("2026-12-01", 3, 4);
    expect(cols.map((c, i) => hasCircle(task({ repeat: "twice-yearly" }), c, i, none))).toEqual([true, false, true, false]);
  });
});

describe("blocks", () => {
  it("counts 15-week and 12-month sheets from the start date", () => {
    expect(weekBlocks("2027-01-01", "2026-12-14", false)).toEqual(["2026-12-14"]);
    expect(weekBlocks("2027-03-01", "2026-12-14", false)).toEqual(["2026-12-14", "2027-03-29"]);
    expect(yearBlock("2027-11-01", "2026-12-14")).toBe("2026-12-01");
    expect(yearBlock("2027-12-01", "2026-12-14")).toBe("2027-12-01");
  });
  it("names each kind's span, with the months as in the app", () => {
    expect(kindSpan("weekly", "2027-01-01", { started: "2026-12-14", fromHalf: false }).replace(/\s/g, " ")).toBe("14 Dec 26 – 28 Mar 27");
    expect(kindSpan("seasonal", "2027-01-01", { started: "2026-12-14", fromHalf: false }).replace(/\s/g, " ")).toBe("Dec 26 – Nov 27");
    expect(weekColumns("2026-12-14").map((c) => c.small).slice(0, 4)).toEqual(["Dec", "Dec", "Dec", "Jan"]);
    expect(monthColumns("2026-09-01", 1, 1)[0].bold).toBe("Sept");
  });
});

describe("paperPages", () => {
  it("prints the front (1–16) and back of each daily page, with a line before Mondays", () => {
    const papers = paperPages(sheetPages([task({ category: "Morning & Night Routines" })]), "2027-01-01", { started: "2026-12-14", fromHalf: false });
    expect(papers.map((p) => [p.span, p.columns.length, p.count])).toEqual([
      ["Fri 1 – Sat 16", 16, 16],
      ["Sun 17 – Sun 31", 15, 16],
    ]);
    expect(papers[0].when).toBe("Jan 27");
    expect(papers[0].columns.filter((c) => c.line).map((c) => c.bold)).toEqual(["4", "11"]);
  });
  it("only prints the back from the 17th", () => {
    const papers = paperPages(sheetPages([task()]), "2027-01-01", { started: "2026-12-14", fromHalf: true });
    expect(papers.map((p) => p.span)).toEqual(["Sun 17 – Sun 31"]);
  });
  it("names a page split over paper pages after its groups, while there are few", () => {
    const some = (length: number, category: string) => Array.from({ length }, () => task({ category, repeat: "weekly" }));
    const titles = (tasks: HomeTask[]) => paperPages(sheetPages(tasks), "2027-01-01", { started: "2026-12-14", fromHalf: false }).map((p) => p.title);
    expect(titles([...some(9, "Home"), ...some(7, "Bathroom")])).toEqual(["Weekly Home", "Weekly Bathroom"]);
    expect(titles([...some(2, "A"), ...some(2, "B"), ...some(2, "C"), ...some(9, "D")])).toEqual(["Weekly home tasks", "Weekly D"]);
  });
});

it("begins a task with a small letter, but not a name in capitals", () => {
  expect(["Make the bed", "Vitamin D", "Q10", "TV remote"].map(lowerFirst)).toEqual(["make the bed", "vitamin D", "Q10", "TV remote"]);
});

describe("normalisePath", () => {
  it("spells out compact numbers and arc flags", () => {
    expect(normalisePath("M3 6h18a.5.5 0 01-1 1")).toBe("M 3 6 h 18 a 0.5 0.5 0 0 1 -1 1");
    expect(normalisePath("m14 12 4 4-4.5.5")).toBe("m 14 12 4 4 -4.5 0.5");
  });
});
