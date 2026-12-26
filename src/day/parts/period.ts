export type Unit = "weeks" | "months" | "years";
/** So many weeks, months or years back, or null for everything. */
export type Period = { n: number; unit: Unit } | null;

const YEAR = 365.25 / 7;
/** How many weeks one has, and the least and most of them there is to choose. */
const UNITS: Record<Unit, { weeks: number; least: number; most: number }> = {
  weeks: { weeks: 1, least: 1, most: 52 },
  months: { weeks: YEAR / 12, least: 1, most: 24 },
  years: { weeks: YEAR, least: 1, most: 10 },
};
const some = (unit: Unit, ...numbers: number[]) => numbers.map((n) => ({ n, unit }));
const OFFERED = [...some("weeks", 1, 2), ...some("months", 1, 2, 3, 6, 9), ...some("years", 1, 2)];

const weeksIn = ({ n, unit }: NonNullable<Period>) => Math.round(n * UNITS[unit].weeks);

export const periodText = (period: Period) => (period ? `${period.n} ${period.n === 1 ? period.unit.slice(0, -1) : period.unit}` : "Everything");

/** The weeks of a period, out of those recorded. */
export const lengthOf = (period: Period, recorded: number) => (period ? Math.min(recorded, weeksIn(period)) : recorded);

/** Only what the records cover, so that nothing is told about years without any. */
export const offeredIn = (recorded: number): Period[] => [...OFFERED.filter((period) => weeksIn(period) <= recorded), null];

/** The numbers to choose for a unit, which can be none. */
export const numbersOf = (unit: Unit, recorded: number) => {
  const { least, most } = UNITS[unit];
  return Array.from({ length: most - least + 1 }, (_, i) => least + i).filter((n) => weeksIn({ n, unit }) <= recorded);
};
export const unitsIn = (recorded: number) => (Object.keys(UNITS) as Unit[]).filter((unit) => numbersOf(unit, recorded).length > 0);

/** The same number in this unit, or the nearest there is. */
export function nearest(n: number, unit: Unit, recorded: number): Period {
  const numbers = numbersOf(unit, recorded);
  return { n: Math.min(numbers.at(-1)!, Math.max(numbers[0], n)), unit };
}
