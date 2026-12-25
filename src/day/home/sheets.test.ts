import { describe, expect, it } from "vitest";
import { dayColumns, hasCircle, kindSpan, monthColumns, paperPages, sharedPageSettings, sheetPages, splitPage, startsIn, weekBlocks, weekColumns, yearBlock } from "./sheets";
import { normalisePath } from "./sheetsPdf";
import { changeTask, tasksFrom, type HomeTask } from "./home";

let n = 0;
function task(over: Partial<HomeTask> = {}): HomeTask {
  n += 1;
  return { id: `t${n}`, name: `Task ${n}`, category: "Kitchen", shared: true, repeat: "daily", perPeriod: 1, sortOrder: n, archived: false, ...over };
}

const none = () => false;

describe("sheetPages", () => {
  it("puts a task on the page of its category, under its section", () => {
    const pages = sheetPages(
      [
        task({ category: "Routines", section: "Morning" }),
        task({ category: "Routines", section: "Night" }),
        task({ category: "Routines", section: "Morning" }),
        task({ category: "Bathroom", repeat: "weekly" }),
        task({ category: "Bathroom", archived: true }),
      ],
      {},
      { "daily/Routines": { icon: "lucide:sun", writeIn: 2 } },
    );
    expect(pages.map((p) => p.key)).toEqual(["daily/Routines", "weekly/Bathroom"]);
    expect(pages[0].sections.map((s) => [s.band, s.rows.length])).toEqual([
      ["Morning", 2],
      ["Night", 1],
    ]);
    expect(pages[0].icon).toBe("lucide:sun");
    expect(pages[0].others).toBe(2);
  });

  it("leaves a note that is only for the app off the paper", () => {
    const [{ sections }] = sheetPages([task({ note: "Blue cloth" }), task({ note: "Blue cloth", noteInApp: true })]);
    expect(sections[0].rows.map((row) => row.note)).toEqual(["Blue cloth", ""]);
  });

  it("keeps a task on the page it was given before its category named it", () => {
    const row = { id: "a", name: "A", category: "Kitchen", page: "Evening", repeat: "daily", is_shared: true };
    const [old] = tasksFrom([row]);
    expect(old.category).toBe("Evening");
    const change = changeTask("a", { ...old, category: "" });
    expect(tasksFrom([{ ...row, ...("edit" in change ? change.edit : {}) }])[0].category).toBe("");
  });

  it("takes a shared page's settings from the household and a personal page's from you", () => {
    const pages = sheetPages(
      [task({ category: "Kitchen" }), task({ category: "Kitchen", shared: false }), task({ category: "Pills", shared: false })],
      { "daily/Kitchen": { icon: "mine" }, "daily/Pills": { icon: "lucide:pill", writeIn: 2 } },
      { "daily/Kitchen": { icon: "ours", writeIn: 1 }, "daily/Pills": { icon: "ignored" } },
    );
    expect(pages.map((p) => [p.key, p.shared, p.icon, p.others])).toEqual([
      ["daily/Kitchen", true, "ours", 1],
      ["daily/Pills", false, "lucide:pill", 2],
    ]);
  });

  it("prints a shared page with no household settings yet without your personal ones", () => {
    const [page] = sheetPages([task({ category: "Kitchen" })], { "daily/Kitchen": { icon: "mine", writeIn: 2 } });
    expect([page.icon, page.others]).toEqual([null, 0]);
  });

  it("lists daily pages first, then weekly, monthly and seasonal", () => {
    const pages = sheetPages([task({ repeat: "quarterly", category: "S" }), task({ repeat: "monthly", category: "M" }), task({ repeat: "weekdays", category: "D" })]);
    expect(pages.map((p) => p.kind)).toEqual(["daily", "monthly", "seasonal"]);
  });
});

describe("sharedPageSettings", () => {
  it("keeps the newest row when both partners saved the same page", () => {
    const settings = sharedPageSettings([
      { kind: "weekly", name: "Kitchen", icon: "old", writeIn: 0, updatedAt: "2026-12-20T10:00:00Z" },
      { kind: "weekly", name: "Kitchen", icon: "new", writeIn: 3, updatedAt: "2026-12-20T11:00:00Z" },
      { kind: "daily", name: "Kitchen", icon: null, writeIn: 0, updatedAt: "2026-12-20T09:00:00Z" },
    ]);
    expect(settings["weekly/Kitchen"]).toMatchObject({ icon: "new", writeIn: 3 });
    expect(settings["daily/Kitchen"]).toMatchObject({ icon: undefined, writeIn: undefined });
  });
});

describe("splitPage", () => {
  it("moves a whole section to the next paper page when it doesn't fit", () => {
    const rows = (k: number, section: string) => Array.from({ length: k }, () => task({ category: "P", section }));
    const [page] = sheetPages([...rows(8, "A"), ...rows(6, "B")]);
    const parts = splitPage(page);
    expect(parts.map((p) => p.map((s) => [s.band, s.rows.length]))).toEqual([[["A", 8]], [["B", 6]]]);
  });

  it("takes the whole last section along with write-in rows that don't fit", () => {
    const rows = (k: number, section: string) => Array.from({ length: k }, () => task({ category: "P", section }));
    const [page] = sheetPages([...rows(6, "A"), ...rows(5, "B")], {}, { "daily/P": { writeIn: 2 } });
    expect(splitPage(page).map((p) => p.map((s) => [s.band, s.rows.length]))).toEqual([[["A", 6]], [["B", 5]]]);
  });

  it("takes two tasks along when one section and its write-in rows need two pages", () => {
    const [page] = sheetPages(Array.from({ length: 13 }, () => task({ category: "Supplements", shared: false })), { "daily/Supplements": { writeIn: 2 } });
    const parts = splitPage(page);
    expect(parts.map((p) => p[0].rows.length)).toEqual([11, 2]);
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
  it("knows when a new sheet starts", () => {
    expect(startsIn("weekly", "2027-01-01", "2026-12-14")).toBe(false);
    expect(startsIn("weekly", "2027-03-01", "2026-12-14")).toBe(true);
    expect(startsIn("monthly", "2027-12-01", "2026-12-14")).toBe(true);
    expect(startsIn("daily", "2027-05-01", "2026-12-14")).toBe(true);
  });
  it("names each kind's span in three-letter months", () => {
    expect(kindSpan("weekly", "2027-01-01", { started: "2026-12-14", fromHalf: false })).toBe("14 Dec 2026 – 28 Mar 2027");
    expect(kindSpan("seasonal", "2027-01-01", { started: "2026-12-14", fromHalf: false })).toBe("Dec 2026 – Nov 2027");
    expect(weekColumns("2026-12-14").map((c) => c.small).slice(0, 4)).toEqual(["Dec", "Dec", "Dec", "Jan"]);
    expect(monthColumns("2026-09-01", 1, 1)[0].bold).toBe("Sep");
  });
});

describe("paperPages", () => {
  it("prints the front (1–16) and back of each daily page, with a line before Mondays", () => {
    const papers = paperPages(sheetPages([task({ category: "Morning & Night Routines" })]), "2027-01-01", { started: "2026-12-14", fromHalf: false });
    expect(papers.map((p) => [p.span, p.columns.length, p.count])).toEqual([
      ["Fri 1 – Sat 16", 16, 16],
      ["Sun 17 – Sun 31", 15, 16],
    ]);
    expect(papers[0].when).toBe("January 2027");
    expect(papers[0].columns.filter((c) => c.line).map((c) => c.bold)).toEqual(["4", "11"]);
  });
  it("only prints the back from the 17th", () => {
    const papers = paperPages(sheetPages([task()]), "2027-01-01", { started: "2026-12-14", fromHalf: true });
    expect(papers.map((p) => p.span)).toEqual(["Sun 17 – Sun 31"]);
  });
  it("names a page split over paper pages after its sections", () => {
    const tasks = [...Array.from({ length: 9 }, () => task({ category: "Weekly Home & Bathroom", section: "Home", repeat: "weekly" })), ...Array.from({ length: 7 }, () => task({ category: "Weekly Home & Bathroom", section: "Bathroom", repeat: "weekly" }))];
    const papers = paperPages(sheetPages(tasks), "2027-01-01", { started: "2026-12-14", fromHalf: false });
    expect(papers.map((p) => p.title)).toEqual(["Weekly Home", "Weekly Bathroom"]);
  });
});

describe("normalisePath", () => {
  it("spells out compact numbers and arc flags", () => {
    expect(normalisePath("M3 6h18a.5.5 0 01-1 1")).toBe("M 3 6 h 18 a 0.5 0.5 0 0 1 -1 1");
    expect(normalisePath("m14 12 4 4-4.5.5")).toBe("m 14 12 4 4 -4.5 0.5");
  });
});
