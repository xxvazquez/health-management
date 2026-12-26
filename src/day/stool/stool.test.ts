import { describe, expect, it } from "vitest";
import type { Row } from "@/data/tables";
import { canDelete, choicesOf, saveChoices, STOOL_SHEET, whereIs, withName, withWord } from "./arrange";
import { layoutFacts, layoutOf, rowsOf } from "../parts/layout";
import { clockIn, coloursFrom, choosePellets, choosePieces, hasDetails, face, inOrder, namesFrom, timed, togglePaper, toggleType, withStored, wordsOf, type Stool } from "./stool";
import { addDays, clockOf, dayOf, momentOf, monthDays } from "../time";

const stool = (more: Partial<Stool> = {}): Stool => ({ id: "s", logged_at: "2026-12-24T08:00:00.000Z", date: "2026-12-24", bristol_scores: [4], ...more });


describe("days", () => {
  it("run from 3 in the morning to 3 the next", () => {
    expect(dayOf(new Date(2026, 11, 25, 2, 59))).toBe("2026-12-24");
    expect(dayOf(new Date(2026, 11, 25, 3, 0))).toBe("2026-12-25");
    expect(momentOf("2026-12-24", "01:30")).toBe(new Date(2026, 11, 25, 1, 30).toISOString());
    expect(momentOf("2026-12-24", "09:38")).toBe(new Date(2026, 11, 24, 9, 38).toISOString());
  });

  it("give every clock time back, also when the clocks change", () => {
    for (const day of ["2026-03-28", "2026-03-29", "2026-10-24", "2026-10-25", "2026-12-31"])
      for (const clock of ["03:05", "12:00", "23:59", "00:10"]) {
        expect(clockOf(momentOf(day, clock))).toBe(clock);
        expect(dayOf(new Date(momentOf(day, clock)))).toBe(day);
      }
  });

  it("follow each other through months and years", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(monthDays("2026-02").days).toHaveLength(28);
    expect(monthDays("2026-12").lead).toBe(1);
  });
});

describe("a stool", () => {
  it("shows the type furthest from 4, and the hours after midnight last", () => {
    expect(face(stool({ bristol_scores: [1, 2] }))).toBe(1);
    expect(face(stool({ bristol_scores: [6, 7] }))).toBe(7);
    const at = (clock: string) => stool({ id: clock, logged_at: momentOf("2026-12-24", clock) });
    expect(inOrder([at("00:30"), at("19:00"), at("08:00")]).map((s) => s.id)).toEqual(["08:00", "19:00", "00:30"]);
  });

  it("keeps the time on the clock where it was recorded, also when that is changed elsewhere", () => {
    const there = { date: "2026-12-24", utc_offset: 540 };
    const inJapan = stool({ ...there, ...timed(there, "14:00") });
    expect(inJapan.logged_at).toBe("2026-12-24T05:00:00.000Z");
    expect(clockIn(inJapan)).toBe("14:00");
    expect(clockIn(stool({ ...inJapan, ...timed(inJapan, "01:30") }))).toBe("01:30");
    expect(timed(inJapan, "01:30").logged_at).toBe("2026-12-24T16:30:00.000Z");
    expect(clockIn(stool({ logged_at: momentOf("2026-12-24", "09:20"), utc_offset: null }))).toBe("09:20");
  });

  it("always keeps one type", () => {
    expect(toggleType(stool(), 4)).toEqual([4]);
    expect(toggleType(stool(), 3)).toEqual([3, 4]);
    expect(toggleType(stool({ bristol_scores: [3, 4] }), 4)).toEqual([3]);
  });

  it("has one grade of paper, and leaves the rest alone", () => {
    expect(togglePaper(["Clean", "Water"], "Dirty")).toEqual(["Dirty", "Water"]);
    expect(togglePaper(["Dirty", "Water"], "Dirty")).toEqual(["Water"]);
  });

  it("reads pieces from either column, and never loses them to pellets", () => {
    const older = stool({ amount: "2–3 pieces" });
    expect(choosePellets(older, "1 pellet")).toEqual({ amount: "1 pellet", piece_amount: "2–3 pieces" });
    expect(choosePieces(older, "1–2 pieces")).toEqual({ amount: null, piece_amount: "1–2 pieces" });
    expect(choosePieces(older, "2–3 pieces")).toEqual({ amount: null, piece_amount: null });
    expect(choosePieces(older, "4+ pieces")).toEqual({ amount: null, piece_amount: "4+ pieces" });
    expect(choosePieces(stool({ amount: "1 pellet" }), "1–2 pieces")).toEqual({ piece_amount: "1–2 pieces" });
  });

  it("knows whether anything but the type is recorded", () => {
    expect([{}, { symptoms: [], note: null }, { time_on_toilet_minutes: 12 }, { hygiene: ["Bidet"] }].map((more) => hasDetails(stool(more)))).toEqual([false, false, true, true]);
  });
});

describe("choices", () => {
  const option = (id: string, label: string, more = {}) => ({ id, kind: "symptom", label, sort_order: 0, is_archived: false, ...more });

  it("are the person's own, in their order, without the archived ones", () => {
    const own = [option("a", "Mucus", { sort_order: 1 }), option("b", "Urgency", { sort_order: 2 }), option("c", "Old", { is_archived: true })];
    const offered = (section: "symptom" | "how", preferences?: Row) => choicesOf(section, own, preferences).filter((choice) => choice.on).map((choice) => choice.label);
    expect(offered("symptom")).toEqual(["Mucus", "Urgency"]);
    expect(offered("symptom", { prefs: { orders: { "stool:symptom": ["b", "a"] } } })).toEqual(["Urgency", "Mucus"]);
    expect(offered("how")).toEqual(["Smelly", "Sticky", "Straining", "Floats", "Partially Floats"]);
  });

  it("still show a word this record holds but the list doesn't", () => {
    expect(withStored(["Mucus"], ["Old", "Mucus", "Old"])).toEqual(["Mucus", "Old"]);
    expect(wordsOf(stool({ characteristics: ["Own"], floatation: null, hygiene: ["Water", "Clean"] }), ["Clean"])).toMatchObject({ how: ["Own"], paper: ["Clean"], washed: ["Water"], size: [] });
  });

  it("use the softer colours for the built-in names, and a colour of one's own as chosen", () => {
    const colour = (label: string, swatch: string) => option(label, label, { kind: "color", swatch });
    const { swatch } = coloursFrom([colour("Green", "#4a7a5c"), colour("Brown", "#123456"), colour("Rust", "#993300")], undefined);
    expect([swatch("Green"), swatch("Brown"), swatch("Rust")]).toEqual(["#66682f", "#123456", "#993300"]);
  });
});

describe("arranging the stool sheet", () => {
  it("keeps every section, whatever was stored", () => {
    const layout = layoutOf(STOOL_SHEET, { prefs: { stoolSheet: { order: ["note", "gone", "size"], hidden: ["paper", "gone"] } } });
    expect(layout.order.slice(0, 3)).toEqual(["note", "size", "symptom"]);
    expect(layout.order).toHaveLength(10);
    expect(layout.hidden).toEqual(["paper"]);
  });

  it("puts two short sections that follow each other on one row", () => {
    const short = (section: string) => section !== "symptom";
    expect(rowsOf(["symptom", "pieces", "size"], short)).toEqual([["symptom"], ["pieces", "size"]]);
    expect(rowsOf(["pieces", "symptom", "size"], short)).toEqual([["pieces"], ["symptom"], ["size"]]);
    expect(rowsOf(["pieces", "size"], () => false)).toEqual([["pieces"], ["size"]]);
    expect(rowsOf(["pieces", "size", "washed"], short)).toEqual([["pieces", "size"], ["washed"]]);
  });

  it("archives a colour without losing how any of them looks", () => {
    const now = choicesOf("colour", [], undefined);
    const changes = saveChoices("colour", now.map((choice) => ({ ...choice, on: choice.label !== "Green" })), [], undefined);
    const own = changes.flatMap((change) => ("row" in change ? [change.row] : []));
    expect(changes).toHaveLength(now.length);
    const colours = coloursFrom(own, undefined);
    expect(colours.words).toEqual(now.map((choice) => choice.label).filter((label) => label !== "Green"));
    for (const { label } of now) expect(colours.swatch(label)).toBe(coloursFrom([], undefined).swatch(label));
  });

  it("says in words everything that was arranged", () => {
    const facts = layoutFacts(STOOL_SHEET, layoutOf(STOOL_SHEET, { prefs: { stoolSheet: { hidden: ["colour"], off: { size: ["Large"] } } } }));
    expect(facts).toContainEqual({ name: "Archived", value: "Colour" });
    expect(facts).toContainEqual({ name: "Size without", value: "Large" });
  });

  it("adds a word once, and brings an archived one back", () => {
    const list = choicesOf("paper", [], undefined);
    expect(withWord("paper", list, " clean ")).toBeNull();
    expect(withWord("paper", list, "  ")).toBeNull();
    expect(withWord("paper", list.map((choice) => ({ ...choice, on: false })), "CLEAN")?.filter((choice) => choice.on)).toMatchObject([{ label: "Clean" }]);
    expect(withWord("paper", list, "Two  sheets")?.at(-1)).toMatchObject({ label: "Two sheets", kind: "paper", on: true });
  });

  it("makes the built-in list the person's own with the first change, then changes only what changed", () => {
    const first = saveChoices("washed", choicesOf("washed", [], undefined).map((choice, i) => ({ ...choice, on: i > 0 })), [], undefined);
    expect(first).toMatchObject([{ row: { kind: "washed", label: "Water", is_archived: true } }, { row: { label: "Water and soap", is_archived: false } }, { row: { label: "Wet wipes" } }]);
    const own = first.map((change) => ("row" in change ? change.row : {}));
    const [water, ...rest] = choicesOf("washed", own, undefined);
    expect(saveChoices("washed", [{ ...water, on: true }, ...rest], own, undefined)).toEqual([{ table: "stool_options", edit: { id: water.id, is_archived: false } }]);
    expect(saveChoices("washed", [...rest, water], own, { prefs: { theme: "x" } })).toMatchObject([{ table: "user_preferences", row: { prefs: { theme: "x", orders: { "stool:washed": [rest[0].id, rest[1].id, water.id] } } } }]);
  });

  it("renames a word without touching what is stored", () => {
    const own: Row[] = [{ id: "a", kind: "characteristic", label: "Smelly", sort_order: 0 }, { id: "b", kind: "floatation", label: "Floats", sort_order: 0 }];
    const before = { prefs: { theme: "x" } };
    const [smelly, floats] = choicesOf("how", own, before);
    const changes = saveChoices("how", withName([smelly, floats], smelly, " Strong  smell "), own, before);
    expect(changes).toEqual([{ table: "user_preferences", row: { prefs: { theme: "x", names: { "stool:how": { Smelly: "Strong smell" } } } } }]);
    const now = "row" in changes[0] ? changes[0].row : undefined;
    expect(choicesOf("how", own, now)).toMatchObject([{ label: "Smelly", name: "Strong smell" }, { name: "Floats" }]);
    expect(namesFrom(now)("how", "Smelly")).toBe("Strong smell");
    // Neither name is free for another word, and both are for the word itself.
    expect(whereIs("how", "strong smell", own, now)).toBe("the list");
    expect(whereIs("how", "Smelly", own, now)).toBe("the list, as “Strong smell”");
    expect(whereIs("how", "Smelly", own, now, smelly)).toBeNull();
    expect(withWord("how", choicesOf("how", own, now), "Smelly")).toBeNull();
    expect(whereIs("washed", "clean", [], undefined)).toBe("Paper");
    // Its first name again, or the word deleted: nothing is left of the other name.
    for (const next of [withName(choicesOf("how", own, now), smelly, "Smelly"), choicesOf("how", own, now).slice(1)])
      expect(saveChoices("how", next, own, now).at(-1)).toMatchObject({ row: { prefs: { theme: "x", names: { "stool:how": {} } } } });
  });

  it("deletes only a word of one's own that no stool holds", () => {
    const own = { id: "a", kind: "paper" as const, label: "Mine", name: "Mine", on: true };
    expect(canDelete(own, [])).toBe(true);
    expect(canDelete(own, [stool({ hygiene: ["Mine"] })])).toBe(false);
    expect(canDelete({ ...own, on: false }, [])).toBe(true);
    expect(canDelete({ ...own, label: "Clean" }, [])).toBe(false);
  });
});
