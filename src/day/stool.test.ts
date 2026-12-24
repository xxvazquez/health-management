import { describe, expect, it } from "vitest";
import { choicesFrom, choosePellets, choosePieces, details, face, inOrder, togglePaper, toggleType, withStored, type Stool } from "./stool";
import { addDays, clockOf, dayOf, momentOf, monthDays } from "./time";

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

  it("always keeps one type", () => {
    expect(toggleType(stool(), 4)).toEqual([4]);
    expect(toggleType(stool(), 3)).toEqual([3, 4]);
    expect(toggleType(stool({ bristol_scores: [3, 4] }), 4)).toEqual([3]);
  });

  it("has one grade of paper, and leaves the washing alone", () => {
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

  it("puts everything recorded in words", () => {
    expect(details(stool({ symptoms: ["Urgency"], floatation: "Partially Floats", hygiene: ["Slightly Dirty", "Water"], time_on_toilet_minutes: 12, note: "After lunch" }))).toBe("Urgency, Partly floats, paper slightly dirty, washed with water, 12 min, After lunch");
    expect(details(stool({ color: "Brown" }))).toBe("Brown");
    expect(details(stool())).toBe("");
  });
});

describe("choices", () => {
  const option = (id: string, label: string, more = {}) => ({ id, kind: "symptom", label, sort_order: 0, is_archived: false, ...more });

  it("are the person's own, in their order, without the hidden ones", () => {
    const own = [option("a", "Mucus", { sort_order: 1 }), option("b", "Urgency", { sort_order: 2 }), option("c", "Old", { is_archived: true })];
    expect(choicesFrom(own, undefined).symptom).toEqual(["Mucus", "Urgency"]);
    expect(choicesFrom(own, { prefs: { orders: { "stool:symptom": ["b", "a"] } } }).symptom).toEqual(["Urgency", "Mucus"]);
    expect(choicesFrom(own, undefined).characteristic).toEqual(["Smelly", "Sticky", "Straining"]);
  });

  it("still show a word this record holds but the list doesn't", () => {
    expect(withStored(["Mucus"], ["Old", null])).toEqual(["Mucus", "Old"]);
  });

  it("use the softer colours for the built-in names, and a colour of one's own as chosen", () => {
    const colour = (label: string, swatch: string) => option(label, label, { kind: "color", swatch });
    const { swatch } = choicesFrom([colour("Green", "#4a7a5c"), colour("Brown", "#123456"), colour("Rust", "#993300")], undefined);
    expect([swatch("Green"), swatch("Brown"), swatch("Rust")]).toEqual(["#66682f", "#123456", "#993300"]);
  });
});
