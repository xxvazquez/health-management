import { describe, expect, it } from "vitest";
import { dayTimelineEntries, isPaperDose } from "./logCandidates";
import type { RawItem, RawLog } from "@/lib/types";

const startOf = (date: string) => {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d).toISOString();
};
const log = (identity: string, itemIdentity: string, updatedAt: string): RawLog => ({
  identity,
  itemIdentity,
  itemType: "supplement",
  date: "2026-11-02",
  value: 1,
  updatedAt,
  mealTag: null,
  productId: null,
});

describe("paper doses in the day timeline", () => {
  const paper = new Map([["mg", new Set(["2026-11-02"])]]);

  it("shows a dose from paper without a time", () => {
    expect(isPaperDose(log("a", "mg", startOf("2026-11-02")), paper)).toBe(true);
  });

  it("keeps a dose tapped in the app at its own time", () => {
    const tapped = new Date(2026, 10, 2, 9, 30).toISOString();
    expect(isPaperDose(log("b", "mg", tapped), paper)).toBe(false);
  });

  it("never treats another supplement's dose as from paper", () => {
    expect(isPaperDose(log("c", "vd", startOf("2026-11-02")), paper)).toBe(false);
    expect(isPaperDose(log("d", "mg", startOf("2026-11-02")), undefined)).toBe(false);
  });

  it("marks the timeline entry as untimed", () => {
    const items = [{ identity: "mg", rawName: "Magnesium", itemType: "supplement", category: "Minerals" } as RawItem];
    const [entry] = dayTimelineEntries(items, [log("a", "mg", startOf("2026-11-02"))], [], "2026-11-02", paper);
    expect(entry).toMatchObject({ untimed: true, time: "Paper" });
  });
});
