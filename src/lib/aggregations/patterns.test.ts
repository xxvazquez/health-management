import { describe, expect, it } from "vitest";
import { allCauseOptions, checkInOutcomes, stoolOutcomes, computeAssociationFromDateSets, fisherExactP, generateTopPatterns, groupLinksByOutcome, linkByDelay, linkIntensity, mantelHaenszelP, matchCategory, matchItem, MIN_MERGE_OVERLAP, mergeOverlappingCauses, patternLinkKey, patternsStartDate, plausibleLags, stoolLinks, type AssociationResult } from "./patterns";
import { makeEvent, makePeriodLog, makeStoolLog } from "@/lib/testFixtures";
import { addDaysToDate } from "./common";

describe("matchItem / matchCategory", () => {
  it("matchItem matches only the exact item name, and only when completed", () => {
    const matcher = matchItem("Coffee");
    expect(matcher.test(makeEvent({ item: "Coffee", completed: true }))).toBe(true);
    expect(matcher.test(makeEvent({ item: "Coffee", completed: false }))).toBe(false);
    expect(matcher.test(makeEvent({ item: "Tea", completed: true }))).toBe(false);
  });

  it("matchCategory matches any completed item in that category", () => {
    const matcher = matchCategory("Dairy");
    expect(matcher.test(makeEvent({ category: "Dairy", item: "Milk", completed: true }))).toBe(true);
    expect(matcher.test(makeEvent({ category: "Dairy", item: "Cheese", completed: true }))).toBe(true);
    expect(matcher.test(makeEvent({ category: "Fruit", completed: true }))).toBe(false);
  });
});

describe("computeAssociationFromDateSets", () => {
  it("computes with/without percentages and their difference at lag 0", () => {
    const tracked = new Set(["2026-01-01", "2026-01-02", "2026-01-03", "2026-01-04"]);
    const cause = new Set(["2026-01-01", "2026-01-02"]); // "with" days
    const outcome = new Set(["2026-01-01", "2026-01-03"]); // occurred on 01 (with) and 03 (without)

    const result = computeAssociationFromDateSets(cause, outcome, tracked, 0, "Cause", "Outcome");
    expect(result.withTotal).toBe(2);
    expect(result.withCount).toBe(1); // only 01-01
    expect(result.withPct).toBe(50);
    expect(result.withoutTotal).toBe(2);
    expect(result.withoutCount).toBe(1); // only 01-03
    expect(result.withoutPct).toBe(50);
    expect(result.diffPct).toBe(0);
  });

  it("shifts the cause date backward by lagDays relative to the outcome date", () => {
    const tracked = new Set(["2026-01-02"]);
    const cause = new Set(["2026-01-01"]); // one day before the tracked outcome date
    const outcome = new Set(["2026-01-02"]);

    const lag0 = computeAssociationFromDateSets(cause, outcome, tracked, 0, "Cause", "Outcome");
    expect(lag0.withTotal).toBe(0); // cause date (01-02, lag 0) not in cause set

    const lag1 = computeAssociationFromDateSets(cause, outcome, tracked, 1, "Cause", "Outcome");
    expect(lag1.withTotal).toBe(1); // cause date shifts back to 01-01, which is in the cause set
    expect(lag1.withCount).toBe(1);
  });

  it("marks sampleTier 'insufficient' below the minimum exposed/unexposed thresholds (10 with, 5 without)", () => {
    const tracked = new Set(Array.from({ length: 10 }, (_, i) => `2026-01-${String(i + 1).padStart(2, "0")}`));
    const cause = new Set(Array.from({ length: 9 }, (_, i) => `2026-01-${String(i + 1).padStart(2, "0")}`)); // only 9 exposed
    const result = computeAssociationFromDateSets(cause, new Set(), tracked, 0, "Cause", "Outcome");
    expect(result.sampleTier).toBe("insufficient");
  });

  it("escalates sample tiers as exposed-day count grows: exploratory -> moderate -> strong", () => {
    const build = (exposedDays: number, totalDays: number) => {
      const tracked = new Set(Array.from({ length: totalDays }, (_, i) => `2026-${String(Math.floor(i / 28) + 1).padStart(2, "0")}-${String((i % 28) + 1).padStart(2, "0")}`));
      const cause = new Set(Array.from(tracked).slice(0, exposedDays));
      return computeAssociationFromDateSets(cause, new Set(), tracked, 0, "Cause", "Outcome");
    };
    expect(build(15, 25).sampleTier).toBe("exploratory"); // 15 with, 10 without
    expect(build(25, 35).sampleTier).toBe("moderate"); // 25 with, 10 without
    expect(build(35, 45).sampleTier).toBe("strong"); // 35 with, 10 without
  });

  it("returns 0/0 percentages (not NaN) when a bucket has zero total", () => {
    const tracked = new Set(["2026-01-01"]);
    const cause = new Set(["2026-01-01"]); // every tracked date has the cause -> "without" bucket is empty
    const result = computeAssociationFromDateSets(cause, new Set(), tracked, 0, "Cause", "Outcome");
    expect(result.withoutTotal).toBe(0);
    expect(result.withoutPct).toBe(0);
  });

  it("skips cause dates outside the cause's own tracked days", () => {
    const tracked = new Set(["2026-01-01", "2026-01-02", "2026-01-03"]);
    const causeTracked = new Set(["2026-01-02", "2026-01-03"]);
    const result = computeAssociationFromDateSets(new Set(["2026-01-02"]), new Set(["2026-01-01"]), tracked, 0, "Cause", "Outcome", {
      causeTrackedDates: causeTracked,
    });
    expect(result.withTotal + result.withoutTotal).toBe(2);
    expect(result.withoutCount).toBe(0);
  });

  it("skips a same-day pair where the cause was logged after the outcome", () => {
    const tracked = new Set(["2026-01-01", "2026-01-02"]);
    const both = new Set(["2026-01-01", "2026-01-02"]);
    const at = (d: string, h: number) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00Z`);
    const result = computeAssociationFromDateSets(both, both, tracked, 0, "Cause", "Outcome", {
      causeTimes: new Map([["2026-01-01", at("2026-01-01", 8)], ["2026-01-02", at("2026-01-02", 20)]]),
      outcomeTimes: new Map([["2026-01-01", at("2026-01-01", 12)], ["2026-01-02", at("2026-01-02", 12)]]),
    });
    expect(result.withTotal).toBe(1);
  });
});

describe("generateTopPatterns", () => {
  it("returns an empty array for no events", () => {
    expect(generateTopPatterns([])).toEqual([]);
  });

  // 60 days: Milk every third day, Bloating the day after each Milk day
  // and now and then on other days too.
  const day = (n: number) => addDaysToDate("2026-03-01", n);
  const linked = Array.from({ length: 60 }, (_, n) => n).flatMap((n) => [
    makeEvent({ itemType: "food", item: "Bread", category: "Grains", date: day(n) }),
    ...(n % 3 === 0 ? [makeEvent({ itemType: "food", item: "Milk", category: "Dairy", date: day(n) })] : []),
    ...(n % 3 === 1 || n % 9 === 5 ? [makeEvent({ itemType: "outcome", item: "Bloating", category: "Digestive Symptom", date: day(n) })] : []),
  ]);

  it("finds a link that holds up, at its plausible delay", () => {
    const [link] = generateTopPatterns(linked);
    expect(link).toMatchObject({ outcomeLabel: "Bloating", causeLabel: "Milk", lagDays: 1 });
  });

  it("skips a pair the user marked not related", () => {
    const links = generateTopPatterns(linked, new Set([patternLinkKey("Bloating", "Milk")]));
    expect(links.some((l) => l.causeLabel === "Milk")).toBe(false);
  });

  it("drops a link where one side is near 0%", () => {
    const perfect = linked.filter((e) => !(e.item === "Bloating" && e.date !== day(0) && [5, 14, 23, 32, 41, 50, 59].map(day).includes(e.date)));
    expect(generateTopPatterns(perfect).some((l) => l.causeLabel === "Milk")).toBe(false);
  });

  it("finds no link when the supplement and the symptom were tracked in different months", () => {
    // Vitamin D every other day for 120 days, then stopped; symptom logging
    // only starts on day 90. Food is logged throughout.
    const events = Array.from({ length: 180 }, (_, n) => n).flatMap((n) => [
      makeEvent({ itemType: "food", item: "Bread", category: "Grains", date: day(n) }),
      ...(n < 120 && n % 2 === 0 ? [makeEvent({ itemType: "supplement", item: "Vitamin D", category: "Vitamins", date: day(n) })] : []),
      ...(n >= 90 && n % 3 !== 1 ? [makeEvent({ itemType: "outcome", item: "Tiredness", category: "Other Symptom", date: day(n) })] : []),
    ]);
    expect(generateTopPatterns(events).some((l) => l.causeLabel === "Vitamin D")).toBe(false);
  });

  it("tests cycle phases as triggers", () => {
    // 28-day cycles with a 5-day period; a headache on every luteal day.
    const periodLogs = Array.from({ length: 7 }, (_, c) => c).flatMap((c) =>
      Array.from({ length: 5 }, (_, i) => makePeriodLog({ date: day(c * 28 + i) })),
    );
    const events = Array.from({ length: 168 }, (_, n) => n).flatMap((n) => {
      const cycleDay = n % 28;
      const luteal = cycleDay >= 15;
      return [
        makeEvent({ itemType: "food", item: "Bread", category: "Grains", date: day(n) }),
        ...(luteal ? [makeEvent({ itemType: "outcome", item: "Headache", category: "Pain", date: day(n) })] : []),
        ...(!luteal && n % 7 === 3 ? [makeEvent({ itemType: "outcome", item: "Headache", category: "Pain", date: day(n) })] : []),
      ];
    });
    const links = generateTopPatterns(events, new Set(), periodLogs);
    expect(links.some((l) => l.causeLabel === "Luteal phase" && l.diffPct > 0)).toBe(true);
  });
});

describe("fisherExactP", () => {
  it("matches the textbook tea-tasting value", () => {
    // [[3, 1], [1, 3]] — two-sided p = 0.486
    expect(fisherExactP(3, 1, 1, 3)).toBeCloseTo(0.486, 3);
  });

  it("is 1 when there is no difference", () => {
    expect(fisherExactP(5, 5, 5, 5)).toBeCloseTo(1, 5);
  });
});

describe("plausibleLags", () => {
  it("allows longer delays for gut symptoms than for tiredness, and never tests menstrual ones", () => {
    expect(plausibleLags("Digestive Symptom")).toEqual([0, 1, 2]);
    expect(plausibleLags("Pain")).toEqual([0, 1]);
    expect(plausibleLags("Other Symptom")).toEqual([0]);
    expect(plausibleLags("Menstrual")).toEqual([]);
  });
});

describe("check-in outcomes", () => {
  const day = (n: number) => addDaysToDate("2026-03-01", n);

  it("treats 1–2 as low, and only knows days with that rating", () => {
    const [mood, energy] = checkInOutcomes([
      { date: day(0), mood: 2, energy: null, overwhelm: null, note: "" },
      { date: day(1), mood: 4, energy: 1, overwhelm: null, note: "" },
    ]);
    expect(mood.label).toBe("Low mood");
    expect([...mood.dates]).toEqual([day(0)]);
    expect(mood.tracked.size).toBe(2);
    expect(energy.label).toBe("Low energy");
    expect(energy.tracked.size).toBe(1);
  });

  it("treats overwhelm of 4–5 as high, and only knows days it was rated", () => {
    const outcomes = checkInOutcomes([
      ...[1, 3, 4, 5].map((overwhelm, n) => ({ date: day(n), mood: null, energy: null, overwhelm, note: "" })),
      { date: day(4), mood: 3, energy: null, overwhelm: null, note: "" },
    ]);
    const high = outcomes.find((o) => o.label === "High overwhelm")!;
    expect([...high.dates]).toEqual([day(2), day(3)]);
    expect(high.tracked.size).toBe(4);
  });

  it("links low energy to a trigger", () => {
    // Low energy on every Pasta day, and now and then otherwise.
    const events = Array.from({ length: 90 }, (_, n) => [
      makeEvent({ itemType: "food", item: "Bread", category: "Grains", date: day(n) }),
      ...(n % 3 === 0 ? [makeEvent({ itemType: "food", item: "Pasta", category: "Grains", date: day(n) })] : []),
    ]).flat();
    const checkIns = Array.from({ length: 90 }, (_, n) => ({ date: day(n), mood: 3, energy: n % 3 === 0 || n % 10 === 1 ? 2 : 4, overwhelm: null, note: "" }));
    const links = generateTopPatterns(events, new Set(), [], checkIns);
    expect(links.some((l) => l.outcomeLabel === "Low energy" && l.causeLabel === "Pasta" && l.diffPct > 0)).toBe(true);
  });
});

describe("stoolOutcomes", () => {
  it("tests hard and loose stools out of the days a bowel movement was logged", () => {
    const logs = [
      makeStoolLog({ date: "2026-01-01", bristolScores: [1] }),
      makeStoolLog({ date: "2026-01-02", bristolScores: [4] }),
      makeStoolLog({ date: "2026-01-03", bristolScores: [5, 6] }),
      makeStoolLog({ date: "2026-01-04", bristolScores: [1, 7] }),
    ];
    const [hard, loose] = stoolOutcomes(logs);
    expect(hard.label).toBe("Hard stool");
    expect(hard.dates).toEqual(new Set(["2026-01-01"]));
    expect(loose.dates).toEqual(new Set(["2026-01-03"]));
    expect(loose.tracked.size).toBe(4);
  });

  it("adds nothing without stool logs", () => {
    expect(stoolOutcomes([])).toEqual([]);
  });
});

describe("cycle-phase stratification", () => {
  const day = (n: number) => addDaysToDate("2026-03-01", n);
  // 28-day cycles with a 5-day period over 168 days; a headache on every
  // luteal day and now and then otherwise.
  const periodLogs = Array.from({ length: 7 }, (_, c) => c).flatMap((c) => Array.from({ length: 5 }, (_, i) => makePeriodLog({ date: day(c * 28 + i) })));
  const luteal = (n: number) => n % 28 >= 15;
  const build = (chocolateOn: (n: number) => boolean) =>
    Array.from({ length: 168 }, (_, n) => n).flatMap((n) => [
      makeEvent({ itemType: "food", item: "Bread", category: "Grains", date: day(n) }),
      ...(chocolateOn(n) ? [makeEvent({ itemType: "food", item: "Chocolate", category: "Sweets", date: day(n) })] : []),
      ...(luteal(n) || n % 7 === 3 ? [makeEvent({ itemType: "outcome", item: "Headache", category: "Other Symptom", date: day(n) })] : []),
    ]);

  it("doesn't credit a food eaten mostly in the luteal phase with that phase's symptoms", () => {
    // Chocolate on most luteal days and few others: a strong crude link
    // that disappears within phases.
    const events = build((n) => (luteal(n) ? n % 4 !== 0 : n % 9 === 0));
    const crude = generateTopPatterns(events);
    expect(crude.some((l) => l.causeLabel === "Chocolate")).toBe(true);
    const adjusted = generateTopPatterns(events, new Set(), periodLogs);
    expect(adjusted.some((l) => l.causeLabel === "Chocolate")).toBe(false);
  });

  it("adjusts merged triggers for the cycle phase too", () => {
    // Cocoa on exactly Chocolate's days: one crude link for both, none within phases.
    const events = build((n) => (luteal(n) ? n % 4 !== 0 : n % 9 === 0)).flatMap((e) => (e.item === "Chocolate" ? [e, { ...e, id: `${e.id}-c`, item: "Cocoa" }] : [e]));
    expect(generateTopPatterns(events).map((l) => l.causeLabel)).toContain("Chocolate + Cocoa");
    const adjusted = generateTopPatterns(events, new Set(), periodLogs);
    expect(adjusted.some((l) => l.causeLabel.includes("Chocolate"))).toBe(false);
  });

  it("returns 1 for strata that carry no information", () => {
    expect(mantelHaenszelP([[3, 0, 0, 0], [0, 0, 2, 2]]).p).toBe(1);
  });

  it("matches a known Mantel–Haenszel statistic", () => {
    // Two identical strata [[10, 5], [3, 12]]: 3.5 more "with & occurred" days than expected in each.
    const { p, excess } = mantelHaenszelP([[10, 5, 3, 12], [10, 5, 3, 12]]);
    expect(excess).toBeCloseTo(7, 5);
    expect(p).toBeLessThan(0.001);
  });
});

describe("linkIntensity", () => {
  const day = (n: number) => addDaysToDate("2026-03-01", n);
  it("averages the symptom's level with and without the trigger", () => {
    const events = Array.from({ length: 60 }, (_, n) => n).flatMap((n) => [
      makeEvent({ itemType: "food", item: "Bread", category: "Grains", date: day(n) }),
      ...(n % 3 === 0 ? [makeEvent({ itemType: "food", item: "Milk", category: "Dairy", date: day(n) })] : []),
      ...(n % 3 === 1 ? [makeEvent({ itemType: "outcome", item: "Bloating", category: "Digestive Symptom", date: day(n), value: 3 })] : []),
      ...(n % 9 === 5 ? [makeEvent({ itemType: "outcome", item: "Bloating", category: "Digestive Symptom", date: day(n), value: 1 })] : []),
    ]);
    const [link] = generateTopPatterns(events);
    const intensity = linkIntensity(events, link);
    expect(intensity).toMatchObject({ withAvg: 3, withoutAvg: 1 });
  });

  it("is null for a symptom only ever logged at one level", () => {
    const events = Array.from({ length: 60 }, (_, n) => n).flatMap((n) => [
      makeEvent({ itemType: "food", item: "Bread", category: "Grains", date: day(n) }),
      ...(n % 3 === 0 ? [makeEvent({ itemType: "food", item: "Milk", category: "Dairy", date: day(n) })] : []),
      ...(n % 3 === 1 || n % 9 === 5 ? [makeEvent({ itemType: "outcome", item: "Bloating", category: "Digestive Symptom", date: day(n) })] : []),
    ]);
    const [link] = generateTopPatterns(events);
    expect(linkIntensity(events, link)).toBeNull();
  });
});

describe("allCauseOptions", () => {
  it("leaves days with no food logged out of a food's tracked days", () => {
    const events = [
      makeEvent({ date: "2026-01-01", item: "Oats", itemType: "food", completed: true }),
      makeEvent({ date: "2026-01-02", item: "Iron", itemType: "supplement", completed: true }),
      makeEvent({ date: "2026-01-03", item: "Rice", itemType: "food", completed: true }),
    ];
    const oats = allCauseOptions(events).find((c) => c.label === "Food: Oats");
    expect(oats?.tracked).toEqual(new Set(["2026-01-01", "2026-01-03"]));
  });
});

describe("month stratification", () => {
  // Six 30-day stretches (March–August; the 31st is left unlogged). Each
  // month's days form a 5×6 grid, day = 6 × row + column: the trigger is
  // on the first `onCols` columns and the symptom on the first `symptomRows`
  // rows, so within a month the two are exactly independent.
  const months = ["2026-03", "2026-04", "2026-05", "2026-06", "2026-07", "2026-08"];
  const date = (m: number, i: number) => `${months[m]}-${String(i + 1).padStart(2, "0")}`;
  const supplement = (item: string, d: string) => makeEvent({ itemType: "supplement", item, category: "Vitamins", date: d });
  const symptom = (d: string) => makeEvent({ itemType: "outcome", item: "Tiredness", category: "Other Symptom", date: d });
  const food = (d: string) => makeEvent({ itemType: "food", item: "Bread", category: "Grains", date: d });
  const build = (onCols: number[], symptomOn: (m: number, row: number, on: boolean) => boolean, triggers = ["Vitamin D"]) =>
    months.flatMap((_, m) =>
      Array.from({ length: 30 }, (_, i) => {
        const on = i % 6 < onCols[m];
        const d = date(m, i);
        return [food(d), ...(on ? triggers.map((t) => supplement(t, d)) : []), ...(symptomOn(m, Math.floor(i / 6), on) ? [symptom(d)] : [])];
      }).flat(),
    );
  // Taken more each month while the symptom fades: 1→5 of 6 days, symptom 4→1 of 5 rows.
  const rising = [1, 2, 3, 4, 5, 5];
  const fading = [4, 4, 3, 2, 1, 1];
  const drifting = (triggers?: string[]) => build(rising, (m, row) => row < fading[m], triggers);

  it("reports no link when trigger and symptom only drift over the months", () => {
    const events = drifting();
    // Pooled over every day, the two look strongly linked…
    const pooled = allCauseOptions(events).find((c) => c.label === "Supplement: Vitamin D")!;
    const tiredness = events.filter((e) => e.item === "Tiredness").map((e) => e.date);
    const all = new Set(events.map((e) => e.date));
    const crude = computeAssociationFromDateSets(pooled.dates, new Set(tiredness), all, 0, "Vitamin D", "Tiredness");
    expect(crude.diffPct).toBeLessThan(-20);
    expect(fisherExactP(crude.withCount, crude.withTotal - crude.withCount, crude.withoutCount, crude.withoutTotal - crude.withoutCount)).toBeLessThan(0.01);
    // …but within each month there's no difference at all.
    expect(generateTopPatterns(events).some((l) => l.causeLabel === "Vitamin D")).toBe(false);
  });

  it("still finds a genuine link that holds within months, despite the drift", () => {
    // Same drift, but within every month the symptom follows the trigger: 4 of 5 rows with it, 1 without.
    const events = build([2, 2, 3, 3, 4, 4], (m, row, on) => row < (on ? 4 : 1) && (m < 3 || row < 3));
    const link = generateTopPatterns(events).find((l) => l.causeLabel === "Vitamin D");
    expect(link).toMatchObject({ outcomeLabel: "Tiredness", lagDays: 0 });
    expect(link!.diffPct).toBeGreaterThan(30);
    // The link's sheet compares the same days.
    const [sameDay] = linkByDelay(events, "Vitamin D", "Tiredness");
    expect(sameDay).toMatchObject({ withTotal: link!.withTotal, withoutTotal: link!.withoutTotal });
  });

  it("finds nothing when the trigger was only ever taken in some months and not others", () => {
    // Every day for three months, then never: plenty of days on each side, none in the same month.
    const events = build([6, 6, 6, 0, 0, 0], (m, row) => row < (m < 3 ? 1 : 4));
    expect(generateTopPatterns(events).some((l) => l.causeLabel === "Vitamin D")).toBe(false);
  });

  it("reports no link for overlapping supplements that only drift together", () => {
    const links = generateTopPatterns(drifting(["Vitamin D", "Folate"]));
    expect(links.some((l) => l.causeLabel.includes("Vitamin D") || l.causeLabel.includes("Folate"))).toBe(false);
  });

  describe("overlapping triggers", () => {
    // Within every month the symptom follows the trigger: 4 of 5 rows with it, 1 without.
    const onCols = [2, 2, 3, 3, 4, 4];
    const genuine = (on: boolean, row: number) => row < (on ? 4 : 1);
    const linked = (triggers: string[]) => build(onCols, (_, row, on) => genuine(on, row), triggers);
    const ofTiredness = (events: ReturnType<typeof build>) => generateTopPatterns(events).filter((l) => l.outcomeLabel === "Tiredness");

    it("shows triggers taken on the same days as one link, not two", () => {
      const single = ofTiredness(linked(["Vitamin D"])).find((l) => l.causeLabel === "Vitamin D")!;
      const links = ofTiredness(linked(["Vitamin D", "Folate"]));
      expect(links.map((l) => l.causeLabel)).toEqual(["Folate + Vitamin D"]);
      expect(links[0]).toMatchObject({ causeMembers: ["Folate", "Vitamin D"], withTotal: single.withTotal, withoutTotal: single.withoutTotal, diffPct: single.diffPct });
    });

    it("gives the merged link's sheet the same days as the list", () => {
      const events = linked(["Vitamin D", "Folate"]);
      const [link] = ofTiredness(events);
      const [sameDay] = linkByDelay(events, link.causeLabel, "Tiredness");
      expect(sameDay).toMatchObject({ withTotal: link.withTotal, withCount: link.withCount, withoutTotal: link.withoutTotal, withoutCount: link.withoutCount });
    });

    it("merges triggers that share at least 85% of their days, leaving out days only one was taken", () => {
      // Folate skipped on one Vitamin D day a month: 6 of 90 days differ (93% overlap).
      const events = linked(["Vitamin D"]).flatMap((e) => (e.item === "Vitamin D" && !e.date.endsWith("-01") ? [e, { ...e, id: `${e.id}-f`, item: "Folate" }] : [e]));
      const single = ofTiredness(linked(["Vitamin D"])).find((l) => l.causeLabel === "Vitamin D")!;
      const links = ofTiredness(events);
      expect(links.map((l) => l.causeLabel)).toEqual(["Folate + Vitamin D"]);
      expect(links[0].withTotal + links[0].withoutTotal).toBe(single.withTotal + single.withoutTotal - 6);
    });

    it("keeps triggers apart below 85% overlap", () => {
      // Folate on Vitamin D's days only in the second row onward: 72 of 90 days (80%).
      const events = linked(["Vitamin D"]).flatMap((e) => (e.item === "Vitamin D" && Number(e.date.slice(8)) > 6 ? [e, { ...e, id: `${e.id}-f`, item: "Folate" }] : [e]));
      const labels = ofTiredness(events).map((l) => l.causeLabel);
      expect(labels).not.toContain("Folate + Vitamin D");
      expect(labels).toContain("Vitamin D");
    });

    it("keeps distinct triggers separate", () => {
      // Zinc on the days Vitamin D isn't taken.
      const events = linked(["Vitamin D"]).flatMap((e) => (e.item === "Bread" && !linked(["Vitamin D"]).some((v) => v.item === "Vitamin D" && v.date === e.date) ? [e, supplement("Zinc", e.date)] : [e]));
      const labels = ofTiredness(events).map((l) => l.causeLabel);
      expect(labels.some((l) => l.includes(" + "))).toBe(false);
      expect(labels).toContain("Vitamin D");
    });

    it("finds nothing for merged triggers without enough days", () => {
      const events = linked(["Vitamin D", "Folate"]).filter((e) => e.date < "2026-04-01");
      expect(ofTiredness(events)).toEqual([]);
    });

    it("hides a merged link when it, or every one of its triggers, was marked not related", () => {
      const events = linked(["Vitamin D", "Folate"]);
      const has = (hidden: string[]) => generateTopPatterns(events, new Set(hidden.map((t) => patternLinkKey("Tiredness", t)))).some((l) => l.causeLabel === "Folate + Vitamin D");
      expect(has(["Folate + Vitamin D"])).toBe(false);
      expect(has(["Folate", "Vitamin D"])).toBe(false);
      expect(has(["Folate"])).toBe(true);
    });

    it("merges at exactly the threshold and not just below it", () => {
      const days = (from: number, to: number) => new Set(Array.from({ length: to - from }, (_, i) => addDaysToDate("2026-03-01", from + i)));
      const cause = (label: string, dates: Set<string>) => ({ label, dates, tracked: days(0, 200) });
      expect(MIN_MERGE_OVERLAP).toBe(0.85);
      // 85 shared of 100 either way: 85%.
      expect(mergeOverlappingCauses([cause("A", days(0, 100)), cause("B", days(0, 85))]).map((c) => c.label)).toEqual(["A + B"]);
      // 84 shared of 100: 84%.
      expect(mergeOverlappingCauses([cause("A", days(0, 100)), cause("B", days(0, 84))]).map((c) => c.label)).toEqual(["A", "B"]);
    });

    it("merges only when every pair in the group overlaps enough", () => {
      const days = (from: number, to: number) => new Set(Array.from({ length: to - from }, (_, i) => addDaysToDate("2026-03-01", from + i)));
      const cause = (label: string, dates: Set<string>) => ({ label, dates, tracked: days(0, 200) });
      // A and B share 90 of 100 days, B and C 90 of 100, A and C only 85 of 105.
      const merged = mergeOverlappingCauses([cause("A", days(0, 95)), cause("B", days(5, 100)), cause("C", days(10, 105))]);
      expect(merged.map((c) => c.label).sort()).toEqual(["A + B", "C"]);
    });
  });

  it("compares cycle phases within months too", () => {
    // A phase link from the cycle-phase tests above still shows when every month holds every phase.
    const day = (n: number) => addDaysToDate("2026-03-01", n);
    const periodLogs = Array.from({ length: 7 }, (_, c) => c).flatMap((c) => Array.from({ length: 5 }, (_, i) => makePeriodLog({ date: day(c * 28 + i) })));
    const events = Array.from({ length: 168 }, (_, n) => n).flatMap((n) => [
      food(day(n)),
      ...(n % 28 >= 15 || n % 7 === 3 ? [makeEvent({ itemType: "outcome", item: "Headache", category: "Pain", date: day(n) })] : []),
    ]);
    const link = generateTopPatterns(events, new Set(), periodLogs).find((l) => l.causeLabel === "Luteal phase");
    expect(link?.diffPct).toBeGreaterThan(0);
    expect(link?.phaseAdjusted).toBeUndefined();
  });
});

describe("Digestion's links", () => {
  // Six 30-day months; within each, Vitamin D and Folate on the first
  // `onCols` columns of a 5×6 grid and a hard stool on 4 of 5 rows with
  // them, 1 without. Every day has a bowel movement logged that evening.
  const months = ["2026-03", "2026-04", "2026-05", "2026-06", "2026-07", "2026-08"];
  const onCols = [2, 2, 3, 3, 4, 4];
  const days = months.flatMap((m, mi) => Array.from({ length: 30 }, (_, i) => ({ d: `${m}-${String(i + 1).padStart(2, "0")}`, on: i % 6 < onCols[mi], row: Math.floor(i / 6) })));
  const events = days.flatMap(({ d, on }) => [
    makeEvent({ itemType: "food", item: "Bread", category: "Grains", date: d }),
    ...(on ? ["Vitamin D", "Folate"].map((item) => makeEvent({ itemType: "supplement", item, category: "Vitamins", date: d })) : []),
  ]);
  const stoolLogs = days.map(({ d, on, row }) => makeStoolLog({ date: d, loggedAt: `${d}T20:00:00.000Z`, bristolScores: [row < (on ? 4 : 1) ? 1 : 4] }));
  const links = generateTopPatterns(events, new Set(), [], [], stoolLogs);

  it("are exactly Patterns' hard and loose stool links, merged triggers included", () => {
    const hard = links.find((l) => l.outcomeLabel === "Hard stool");
    expect(hard).toMatchObject({ causeLabel: "Folate + Vitamin D", causeMembers: ["Folate", "Vitamin D"] });
    expect(stoolLinks(links)).toEqual(links.filter((l) => l.outcomeLabel === "Hard stool" || l.outcomeLabel === "Loose stool"));
    expect(stoolLinks(links)).toContain(hard);
  });

  it("open a sheet comparing the same days as the row", () => {
    for (const link of stoolLinks(links)) {
      const atLag = linkByDelay(events, link.causeLabel, link.outcomeLabel, [], [], stoolLogs)[link.lagDays];
      expect(atLag).toMatchObject({ withCount: link.withCount, withTotal: link.withTotal, withoutCount: link.withoutCount, withoutTotal: link.withoutTotal });
    }
  });

  it("use the whole history, from the first logged day", () => {
    expect(patternsStartDate(events)).toBe("2026-03-01");
    expect(patternsStartDate([])).toBeNull();
    // The default 30-day range alone is too short to test, so a screen's range never produces a link.
    const recent = (d: string) => d >= "2026-08-01";
    expect(generateTopPatterns(events.filter((e) => recent(e.date)), new Set(), [], [], stoolLogs.filter((s) => recent(s.date)))).toEqual([]);
  });
});

describe("groupLinksByOutcome", () => {
  it("lists each outcome once, keeping the order of its strongest link", () => {
    const link = (outcomeLabel: string, causeLabel: string) => ({ outcomeLabel, causeLabel }) as AssociationResult;
    const groups = groupLinksByOutcome([link("Bloating", "Milk"), link("Headache", "Coffee"), link("Bloating", "Onion")]);
    expect(groups.map((g) => [g.outcome, g.links.map((l) => l.causeLabel)])).toEqual([
      ["Bloating", ["Milk", "Onion"]],
      ["Headache", ["Coffee"]],
    ]);
  });
});
