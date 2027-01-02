// What a record counts as. The app shows it by these rules, and home-reminders
// writes the weekly email by the same ones.

/** The Bristol types by how hard they are. */
export const BANDS = [
  { band: "hard", name: "Hard", types: [1, 2] },
  { band: "usual", name: "Normal", types: [3, 4] },
  { band: "loose", name: "Loose", types: [5, 6, 7] },
] as const;
export type Kind = (typeof BANDS)[number]["band"];
export const band = (type: number): Kind => BANDS.find(({ types }) => (types as readonly number[]).includes(type))!.band;
/** How much of a stool was of each kind: one of types 2 and 5 is half hard and half loose. Together they make one. */
export const kindsOf = (types: number[]) => Object.fromEntries(BANDS.map(({ band: kind }) => [kind, types.filter((type) => band(type) === kind).length / types.length])) as Record<Kind, number>;
/** Thirds that make a whole do so exactly. */
export const added = (parts: number[]) => Math.round(parts.reduce((sum, part) => sum + part, 0) * 1e6) / 1e6;

/** Its short name, what is counted in it, how far its arrows go, and the words for a higher, a lower and the highest one. */
interface Counted {
  short: string;
  title: string;
  step: number;
  up: string;
  down: string;
  best: string;
}
export const UNIT: Record<string, Counted> = {
  kg: { short: "kg", title: "Weight", step: 1.25, up: "heavier", down: "lighter", best: "heaviest" },
  minutes: { short: "min", title: "Time", step: 1, up: "longer", down: "shorter", best: "longest" },
  hours: { short: "h", title: "Time", step: 0.25, up: "longer", down: "shorter", best: "longest" },
  reps: { short: "reps", title: "Repetitions", step: 1, up: "more", down: "fewer", best: "most" },
};
export const unitOf = (unit: string): Counted => UNIT[unit] ?? { short: unit, title: "Amount", step: 1, up: "more", down: "less", best: "most" };
export const amountIn = (value: number, unit: string) => `${value} ${value === 1 && unit === "reps" ? "rep" : unitOf(unit).short}`;
/** The extra units these records have, in the order of the exercise. One that isn't asked for any more comes last. */
export function extrasIn(units: string[], records: Record<string, number>[]): string[] {
  const there = new Set(records.flatMap((extras) => Object.keys(extras)));
  return [...units.filter((unit) => there.has(unit)), ...[...there].filter((unit) => !units.includes(unit)).sort()];
}
/** What else was recorded: "25 min, 210 kcal". Empty without any. */
export const extrasText = (units: string[], extras: Record<string, number>) => extrasIn(units, [extras]).map((unit) => amountIn(extras[unit], unit)).join(", ");
/** Counted by the phone, not lifted. */
export const STEPS = "steps";
/** Two decimals, so that 1.25 can be added again and again. */
export const rounded = (value: number) => Math.round(value * 100) / 100;
/** "2.5 kg heavier than the time before". */
export function changeIn(change: number, unit: string): string {
  const { short, up, down } = unitOf(unit);
  return change === 0 ? "the same as the time before" : `${Math.abs(change)} ${short} ${change > 0 ? up : down} than the time before`;
}

/** Who did something: the person it is about, the other one, or both together. */
export type Who = "me" | "partner" | "both";
/** How often each person did something. What they did together counts for each of them, and once in `all`. */
export interface Share {
  me: number;
  partner: number;
  both: number;
  all: number;
}
export const times = (done: { amount: number }[]) => done.reduce((sum, one) => sum + one.amount, 0);
export function shareFrom(done: { who: Who; amount: number }[]): Share {
  const by = (who: Who) => times(done.filter((one) => one.who === who));
  const [me, partner, both] = [by("me"), by("partner"), by("both")];
  return { me: me + both, partner: partner + both, both, all: me + partner + both };
}
export const some = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;

/** What is asked of everyone, each from 1, which is low, to 5. */
export const FEELINGS = [
  { id: "mood", name: "Mood" },
  { id: "energy", name: "Energy" },
  { id: "overwhelm", name: "Overwhelm" },
] as const;
/** Whether such an answer is low (0), in the middle (1) or high (2). */
export const levelOf = (n: number) => (n < 3 ? 0 : n > 3 ? 2 : 1);
