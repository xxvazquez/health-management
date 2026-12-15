import { describe, expect, it } from "vitest";
import type { LabMarker } from "@/lib/supabase/labs";
import {
  clipMarkers,
  comparableReadings,
  lastDraw,
  olderThanAYear,
  outOfRangeLabs,
  outsideDistance,
  effectiveRange,
  labsSpan,
  latestResults,
  markerHighlights,
  parseNum,
  BAND_LEFT_PCT,
  BAND_RIGHT_PCT,
  rangeBar,
  rangeStatus,
  summariseWindow,
} from "./labs";

function marker(partial: Partial<LabMarker> & { id: string; name: string }): LabMarker {
  return {
    panelId: null,
    unit: null,
    refLow: null,
    refHigh: null,
    optimalLow: null,
    optimalHigh: null,
    sortOrder: 0,
    results: [],
    ...partial,
  };
}

function result(measuredOn: string, value: number) {
  return { id: `${measuredOn}-${value}`, markerId: "m", measuredOn, value, lab: null, note: null };
}

describe("rangeStatus", () => {
  it("returns null without a reference range", () => {
    expect(rangeStatus(5, null, null)).toBeNull();
  });
  it("flags below low and above high, bounds inclusive", () => {
    expect(rangeStatus(0.2, 0.4, 4)).toBe("low");
    expect(rangeStatus(5, 0.4, 4)).toBe("high");
    expect(rangeStatus(0.4, 0.4, 4)).toBe("in");
  });
  it("handles a one-sided range", () => {
    expect(rangeStatus(10, 30, null)).toBe("low");
    expect(rangeStatus(2, null, 4)).toBe("in");
  });
});

describe("effectiveRange", () => {
  it("prefers the optimal range when one is set", () => {
    expect(effectiveRange({ refLow: 15, refHigh: 150, optimalLow: 50, optimalHigh: 120 })).toEqual({
      low: 50,
      high: 120,
      basis: "optimal",
    });
  });
  it("falls back to the reference range, then to nothing", () => {
    expect(effectiveRange({ refLow: 0.4, refHigh: 4, optimalLow: null, optimalHigh: null })).toEqual({
      low: 0.4,
      high: 4,
      basis: "reference",
    });
    expect(effectiveRange({ refLow: null, refHigh: null, optimalLow: null, optimalHigh: null })).toEqual({
      low: null,
      high: null,
      basis: null,
    });
  });
});

describe("rangeBar", () => {
  it("puts every band in the same place", () => {
    const a = rangeBar(80, 95)!;
    const b = rangeBar(0.4, 4)!;
    expect(a.bandLeftPct).toBe(BAND_LEFT_PCT);
    expect(a.bandRightPct).toBe(BAND_RIGHT_PCT);
    expect(b.bandLeftPct).toBe(a.bandLeftPct);
    expect(b.bandRightPct).toBe(a.bandRightPct);
  });
  it("places in-band values inside the band, proportionally", () => {
    const bar = rangeBar(80, 95)!;
    expect(bar.pct(80)).toBe(BAND_LEFT_PCT);
    expect(bar.pct(95)).toBe(BAND_RIGHT_PCT);
    expect(bar.pct(87.5)).toBeCloseTo(50);
  });
  it("puts low values left and high values right, stopping short of the ends", () => {
    const bar = rangeBar(1.9, 7)!;
    expect(bar.pct(1.3)).toBeLessThan(BAND_LEFT_PCT);
    expect(bar.pct(1.3)).toBeGreaterThan(0);
    expect(bar.pct(-1000)).toBeCloseTo(2);
    expect(bar.pct(7.2)).toBeGreaterThan(BAND_RIGHT_PCT);
    expect(bar.pct(10_000)).toBeCloseTo(98);
  });
  it("runs a one-sided band to its open end", () => {
    const low = rangeBar(40, null)!;
    expect(low.bandRightPct).toBe(100);
    expect(low.pct(30)).toBeLessThan(BAND_LEFT_PCT);
    expect(low.pct(60)).toBeGreaterThan(BAND_LEFT_PCT);
    expect(low.pct(1e6)).toBeLessThanOrEqual(100);
    const high = rangeBar(null, 5)!;
    expect(high.bandLeftPct).toBe(0);
    expect(high.pct(6)).toBeGreaterThan(BAND_RIGHT_PCT);
    expect(high.pct(2)).toBeLessThan(BAND_RIGHT_PCT);
    expect(high.pct(-1e6)).toBeGreaterThanOrEqual(0);
  });
  it("is null without a usable range", () => {
    expect(rangeBar(null, null)).toBeNull();
    expect(rangeBar(5, 5)).toBeNull();
  });
});

describe("parseNum", () => {
  it("accepts comma or dot separators, rejects non-numbers", () => {
    expect(parseNum("1,5")).toBe(1.5);
    expect(parseNum(" 12 ")).toBe(12);
    expect(parseNum("")).toBeNull();
    expect(parseNum("x")).toBeNull();
  });
});

describe("labsSpan", () => {
  it("spans the oldest and newest reading across markers", () => {
    const markers = [
      marker({ id: "a", name: "A", results: [result("2020-01-01", 1), result("2022-06-01", 2)] }),
      marker({ id: "b", name: "B", results: [result("2019-03-03", 1), result("2021-01-01", 2)] }),
    ];
    expect(labsSpan(markers)).toEqual({ start: "2019-03-03", end: "2022-06-01" });
  });
  it("is null with no readings", () => {
    expect(labsSpan([marker({ id: "a", name: "A" })])).toBeNull();
  });
});

describe("clipMarkers", () => {
  it("drops readings before the cutoff and markers left empty", () => {
    const markers = [
      marker({ id: "a", name: "A", results: [result("2020-01-01", 1), result("2025-01-01", 2)] }),
      marker({ id: "b", name: "B", results: [result("2019-01-01", 1)] }),
    ];
    const clipped = clipMarkers(markers, "2024-01-01");
    expect(clipped).toHaveLength(1);
    expect(clipped[0].id).toBe("a");
    expect(clipped[0].results).toHaveLength(1);
  });
  it("returns every non-empty marker for a null cutoff", () => {
    const markers = [marker({ id: "a", name: "A", results: [result("2020-01-01", 1)] }), marker({ id: "b", name: "B" })];
    expect(clipMarkers(markers, null)).toHaveLength(1);
  });
});

describe("summariseWindow", () => {
  it("is null for an empty window", () => {
    expect(summariseWindow([])).toBeNull();
  });
  it("returns the mean, spread, latest and the reading before it", () => {
    const s = summariseWindow([result("2025-01-01", 2), result("2025-06-01", 4), result("2025-03-01", 3)])!;
    expect(s.count).toBe(3);
    expect(s.mean).toBe(3);
    expect(s.min).toBe(2);
    expect(s.max).toBe(4);
    expect(s.latest).toBe(4);
    expect(s.latestOn).toBe("2025-06-01");
    expect(s.previous).toBe(3);
  });
  it("has no previous with a single reading", () => {
    const s = summariseWindow([result("2025-01-01", 2)])!;
    expect(s.mean).toBe(2);
    expect(s.previous).toBeNull();
  });
});

describe("latestResults", () => {
  const r = (measuredOn: string, value: number) => ({ id: `${measuredOn}-${value}`, markerId: "m", measuredOn, value, lab: null, note: null });

  it("keeps each marker's newest result, however old, and drops markers with none", () => {
    const markers = [
      marker({ id: "alp", name: "ALP", results: [r("2024-03-01", 70), r("2023-01-01", 60)] }),
      marker({ id: "fer", name: "Ferritin", results: [r("2025-01-01", 30), r("2026-08-26", 41)] }),
      marker({ id: "none", name: "None" }),
    ];
    expect(latestResults(markers).map((m) => [m.id, m.results.map((x) => x.measuredOn)])).toEqual([
      ["alp", ["2024-03-01"]],
      ["fer", ["2026-08-26"]],
    ]);
  });
});

describe("markerHighlights", () => {
  const r = (measuredOn: string, value: number) => ({ id: `${measuredOn}-${value}`, markerId: "m", measuredOn, value, lab: null, note: null });

  it("lists out-of-range first, then back in range, then notable moves, and skips small moves", () => {
    const markers = [
      marker({ id: "moved", name: "Moved", refLow: 0, refHigh: 10, results: [r("2026-01-01", 3), r("2026-05-10", 7)] }),
      marker({ id: "still", name: "Still", refLow: 0, refHigh: 10, results: [r("2026-01-01", 5), r("2026-05-10", 5.5)] }),
      marker({ id: "back", name: "Back", refLow: 0, refHigh: 10, results: [r("2026-01-01", 12), r("2026-05-11", 9)] }),
      marker({ id: "high", name: "High", refLow: 0, refHigh: 10, results: [r("2026-01-01", 9), r("2026-05-08", 11)] }),
      marker({ id: "old", name: "Old", refLow: 0, refHigh: 10, results: [r("2025-01-01", 20)] }),
    ];
    const summary = markerHighlights(markers, "2026-05-05", "2026-05-11");
    expect(summary.measured).toBe(4);
    expect(summary.items.map((i) => [i.marker.id, i.kind])).toEqual([
      ["high", "out"],
      ["back", "back"],
      ["moved", "moved"],
    ]);
    expect(summary.items[0].previous).toEqual({ value: 9, measuredOn: "2026-01-01" });
  });

  it("judges a marker without a two-sided range by relative change", () => {
    const markers = [
      marker({ id: "a", name: "A", results: [r("2026-01-01", 100), r("2026-05-10", 125)] }),
      marker({ id: "b", name: "B", results: [r("2026-01-01", 100), r("2026-05-10", 110)] }),
    ];
    expect(markerHighlights(markers, "2026-05-04", "2026-05-10").items.map((i) => i.marker.id)).toEqual(["a"]);
  });
});

describe("lastDraw", () => {
  it("is null with no results", () => {
    expect(lastDraw([marker({ id: "a", name: "A" })])).toBeNull();
  });

  it("reads only the newest day and counts results without a range apart", () => {
    const markers = [
      marker({ id: "fe", name: "Ferritin", refLow: 15, refHigh: 150, results: [{ id: "1", markerId: "fe", measuredOn: "2026-05-11", value: 200, lab: null, note: null }] }),
      marker({ id: "wbc", name: "Leukocytes", refLow: 4, refHigh: 10, results: [
        { id: "2", markerId: "wbc", measuredOn: "2026-03-01", value: 5, lab: null, note: null },
        { id: "3", markerId: "wbc", measuredOn: "2026-05-11", value: 2.9, lab: null, note: null },
      ] }),
      marker({ id: "hb", name: "Hemoglobin", refLow: 12, refHigh: 16, results: [{ id: "4", markerId: "hb", measuredOn: "2026-05-11", value: 13, lab: null, note: null }] }),
      marker({ id: "x", name: "No range", results: [{ id: "5", markerId: "x", measuredOn: "2026-05-11", value: 1, lab: null, note: null }] }),
      marker({ id: "old", name: "Old", refLow: 1, refHigh: 2, results: [{ id: "6", markerId: "old", measuredOn: "2026-01-01", value: 9, lab: null, note: null }] }),
    ];
    const draw = lastDraw(markers)!;
    expect(draw.date).toBe("2026-05-11");
    expect(draw.measured).toBe(4);
    expect([draw.high, draw.low, draw.inRange]).toEqual([1, 1, 1]);
    expect(draw.out.map((i) => i.marker.id).sort()).toEqual(["fe", "wbc"]);
    expect(draw.out.find((i) => i.marker.id === "wbc")?.previous?.value).toBe(5);
  });
});

describe("comparableReadings", () => {
  it("compares readings from the same lab or with no lab recorded", () => {
    expect(comparableReadings({ lab: null }, { lab: null })).toBe(true);
    expect(comparableReadings({ lab: "Synevo" }, { lab: null })).toBe(true);
    expect(comparableReadings({ lab: " synevo" }, { lab: "Synevo " })).toBe(true);
  });
  it("doesn't compare readings from two different labs", () => {
    expect(comparableReadings({ lab: "Synevo" }, { lab: "Diagnostyka" })).toBe(false);
  });
});

describe("olderThanAYear", () => {
  it("marks a reading over 365 days before today", () => {
    expect(olderThanAYear("2025-12-14", "2026-12-15")).toBe(true);
    expect(olderThanAYear("2025-12-15", "2026-12-15")).toBe(false);
    expect(olderThanAYear("2026-12-15", "2026-12-15")).toBe(false);
  });
});

describe("previous-test comparison", () => {
  const r = (measuredOn: string, value: number, lab: string | null = null) => ({ id: `${measuredOn}-${value}`, markerId: "m", measuredOn, value, lab, note: null });

  it("keeps the previous reading and its date when it's comparable", () => {
    const s = summariseWindow([r("2025-01-01", 2, "Synevo"), r("2025-06-01", 4, "Synevo")])!;
    expect([s.previous, s.previousOn]).toEqual([2, "2025-01-01"]);
  });

  it("drops the change when the previous reading came from another lab", () => {
    const s = summariseWindow([r("2025-01-01", 2, "Synevo"), r("2025-06-01", 4, "Diagnostyka")])!;
    expect([s.previous, s.previousOn]).toEqual([null, null]);
    expect(s.count).toBe(2);
  });

  it("doesn't call a reading back in range or moved against another lab's", () => {
    const markers = [
      marker({ id: "back", name: "Back", refLow: 0, refHigh: 10, results: [r("2026-01-01", 12, "A"), r("2026-05-10", 9, "B")] }),
      marker({ id: "moved", name: "Moved", refLow: 0, refHigh: 10, results: [r("2026-01-01", 1, "A"), r("2026-05-10", 9, "B")] }),
      marker({ id: "high", name: "High", refLow: 0, refHigh: 10, results: [r("2026-01-01", 9, "A"), r("2026-05-10", 11, "B")] }),
    ];
    const { items } = markerHighlights(markers, "2026-05-10", "2026-05-10");
    expect(items.map((i) => [i.marker.id, i.kind, i.previous])).toEqual([["high", "out", null]]);
  });
});

describe("lastDraw rows", () => {
  const r = (measuredOn: string, value: number, lab: string | null = null) => ({ id: `${measuredOn}-${value}`, markerId: "m", measuredOn, value, lab, note: null });

  it("lists every marker from the test, out of range first, then the rest A–Z", () => {
    const markers = [
      marker({ id: "zinc", name: "Zinc", refLow: 10, refHigh: 20, results: [r("2026-05-11", 15)] }),
      marker({ id: "fe", name: "Ferritin", refLow: 15, refHigh: 150, results: [r("2026-05-11", 200)] }),
      marker({ id: "alb", name: "Albumin", results: [r("2026-05-11", 4)] }),
      marker({ id: "wbc", name: "Leukocytes", refLow: 4, refHigh: 10, results: [r("2026-05-11", 2.9)] }),
      marker({ id: "old", name: "Old", refLow: 1, refHigh: 2, results: [r("2024-01-01", 9)] }),
    ];
    const draw = lastDraw(markers)!;
    const outIds = draw.rows.slice(0, 2).map((x) => x.marker.id).sort();
    expect(outIds).toEqual(["fe", "wbc"]);
    expect(draw.rows.slice(2).map((x) => x.marker.id)).toEqual(["alb", "zinc"]);
    expect(draw.rows).toHaveLength(draw.measured);
  });

  it("keeps the previous reading only when it's comparable, and never drops history", () => {
    const sameLab = marker({ id: "a", name: "A", refLow: 0, refHigh: 10, results: [r("2026-01-01", 4, "X"), r("2026-05-11", 5, "X")] });
    const otherLab = marker({ id: "b", name: "B", refLow: 0, refHigh: 10, results: [r("2026-01-01", 4, "X"), r("2026-05-11", 5, "Y")] });
    const draw = lastDraw([sameLab, otherLab])!;
    expect(draw.rows.map((x) => [x.marker.id, x.previous])).toEqual([
      ["a", { value: 4, measuredOn: "2026-01-01" }],
      ["b", null],
    ]);
    expect(draw.rows.map((x) => x.marker.results.length)).toEqual([2, 2]);
  });
});

describe("outsideDistance", () => {
  it("measures band-widths past the nearer limit for a two-sided range", () => {
    expect(outsideDistance(12, 0, 10)).toBeCloseTo(0.2);
    expect(outsideDistance(-5, 0, 10)).toBeCloseTo(0.5);
  });

  it("is 0 inside the band or with no band", () => {
    expect(outsideDistance(5, 0, 10)).toBe(0);
    expect(outsideDistance(5, null, null)).toBe(0);
  });

  it("falls back to a share of the one limit for one-sided or zero-width ranges", () => {
    expect(outsideDistance(6, null, 5)).toBeCloseTo(0.2);
    expect(outsideDistance(30, 40, null)).toBeCloseTo(0.25);
    expect(outsideDistance(6, 5, 5)).toBeCloseTo(0.2);
    expect(outsideDistance(0.5, null, 0)).toBeCloseTo(0.5);
  });
});

describe("outOfRangeLabs", () => {
  const today = "2026-12-15";

  it("lists the last test's out-of-range markers, furthest out first", () => {
    const markers = [
      marker({ id: "a", name: "A", refLow: 0, refHigh: 10, unit: "g/L", results: [result("2026-05-11", 11)] }),
      marker({ id: "b", name: "B", refLow: 4, refHigh: 12, results: [result("2026-05-11", 2)] }),
      marker({ id: "c", name: "C", refHigh: 5, results: [result("2026-05-11", 7.5)] }),
      marker({ id: "d", name: "D", refLow: 1, refHigh: 2, results: [result("2026-05-11", 1.5)] }),
      marker({ id: "e", name: "E", results: [result("2026-05-11", 99)] }),
    ];
    const out = outOfRangeLabs(markers, today)!;
    expect(out.date).toBe("2026-05-11");
    expect(out.items.map((i) => i.marker.id)).toEqual(["c", "b", "a"]);
    expect(out.items[0]).toMatchObject({ value: 7.5, status: "high", low: null, high: 5, basis: "reference" });
  });

  it("only reads the latest test day", () => {
    const markers = [
      marker({ id: "a", name: "A", refLow: 0, refHigh: 10, results: [result("2026-03-01", 20)] }),
      marker({ id: "b", name: "B", refLow: 0, refHigh: 10, results: [result("2026-05-11", 11)] }),
    ];
    expect(outOfRangeLabs(markers, today)!.items.map((i) => i.marker.id)).toEqual(["b"]);
  });

  it("judges against the optimal range when one is set", () => {
    const markers = [marker({ id: "a", name: "A", refLow: 0, refHigh: 100, optimalLow: 40, optimalHigh: 60, results: [result("2026-05-11", 70)] })];
    expect(outOfRangeLabs(markers, today)!.items[0]).toMatchObject({ status: "high", low: 40, high: 60, basis: "optimal" });
  });

  it("breaks ties by name", () => {
    const markers = [
      marker({ id: "z", name: "Zinc", refLow: 0, refHigh: 10, results: [result("2026-05-11", 12)] }),
      marker({ id: "i", name: "Iron", refLow: 0, refHigh: 10, results: [result("2026-05-11", 12)] }),
    ];
    expect(outOfRangeLabs(markers, today)!.items.map((i) => i.marker.name)).toEqual(["Iron", "Zinc"]);
  });

  it("returns null for a test over a year old, all in range, no range, or no data", () => {
    expect(outOfRangeLabs([marker({ id: "a", name: "A", refLow: 0, refHigh: 10, results: [result("2025-12-01", 20)] })], today)).toBeNull();
    expect(outOfRangeLabs([marker({ id: "a", name: "A", refLow: 0, refHigh: 10, results: [result("2026-05-11", 5)] })], today)).toBeNull();
    expect(outOfRangeLabs([marker({ id: "a", name: "A", results: [result("2026-05-11", 5)] })], today)).toBeNull();
    expect(outOfRangeLabs([], today)).toBeNull();
  });
});
