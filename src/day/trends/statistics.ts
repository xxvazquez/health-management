/** One recorded value, and the number of the week it is from. */
export interface Point {
  week: number;
  value: number;
}

/** As a graph has it. */
export const dot = ({ week: at, value }: Point) => ({ at, value });

/** How something went over a period: how much it changed, and the line that says so. */
export interface Trend {
  by: number;
  /** Where the line starts and ends. */
  from: Point;
  to: Point;
  /** How often as much would come by chance. */
  chance: number;
}

export const middle = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const half = sorted.length >> 1;
  return sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
};

/** How often a normal distribution lies at least this many standard deviations from its middle, on either side (Abramowitz and Stegun 26.2.17). */
export function beyond(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const tail = t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return (2 * Math.exp((-z * z) / 2) * tail) / Math.sqrt(2 * Math.PI);
}
/** Which of several findings to tell, when `all` were looked at: among many, some come by chance alone. Of those told at most 5% are expected to (Benjamini and Hochberg). */
export function telling(chances: (number | null)[], all: number): boolean[] {
  const sorted = chances.filter((one) => one !== null).sort((a, b) => a - b);
  const most = sorted.findLast((chance, i) => chance <= (0.05 * (i + 1)) / all) ?? -1;
  return chances.map((chance) => chance !== null && chance <= most);
}

/** 95% of a normal distribution lies within this many standard deviations. */
const Z = 1.96;
export const LEAST_WEEKS = 6;
const ROUND_TO = 0.5;

/** How much less a number of weeks says when each resembles the one before it: 1 when they don't, 2 when it takes twice as many.
 * It comes from how far neighbouring weeks lie to the same side of what is `expected` (their correlation, corrected for few weeks,
 * and its effect on the variance as Yue and Wang have it). `given` is how many numbers were taken from the same weeks to expect it. */
export function likeness(points: Point[], expected: (point: Point) => number, given: number): number {
  const n = points.length;
  const off = points.map((point) => point.value - expected(point));
  const spread = off.reduce((sum, one) => sum + one * one, 0) / n;
  const pairs = off.slice(1).flatMap((one, i) => (points[i + 1].week - points[i].week === 1 ? [one * off[i]] : []));
  if (!spread || pairs.length < 3) return 1;
  const found = pairs.reduce((a, b) => a + b, 0) / pairs.length / spread;
  const alike = Math.min(0.9, Math.max(0, (n * found + given) / Math.max(1, n - given - 2)));
  let more = 1;
  for (let apart = 1; apart < n; apart++) more += 2 * (1 - apart / n) * alike ** apart;
  return more;
}

/** The change over all the points: the middle of the slopes between every two of them (Theil-Sen), which one
 * easy or missed week can't move. Null unless it is at least one step of the values and wouldn't come by
 * chance (Mann-Kendall, 5%), from 6 recorded weeks on. Weeks without a record are left out.
 * Weeks that resemble each other count for less, so that a run of good weeks isn't taken for a trend. */
export function trendOf(points: Point[]): Trend | null {
  const n = points.length;
  if (n < LEAST_WEEKS) return null;
  const slopes: number[] = [];
  let sign = 0;
  points.forEach((one, i) => {
    for (const other of points.slice(i + 1)) {
      slopes.push((other.value - one.value) / (other.week - one.week));
      sign += Math.sign(other.value - one.value);
    }
  });
  const times = new Map<number, number>();
  for (const { value } of points) times.set(value, (times.get(value) ?? 0) + 1);
  const values = [...times.keys()].sort((a, b) => a - b);
  const step = Math.min(...values.slice(1).map((value, i) => value - values[i]));
  const ties = [...times.values()].reduce((sum, k) => sum + k * (k - 1) * (2 * k + 5), 0);
  const variance = (n * (n - 1) * (2 * n + 5) - ties) / 18;

  const slope = middle(slopes);
  const start = middle(points.map(({ week, value }) => value - slope * week));
  const on = ({ week }: Point): Point => ({ week, value: start + slope * week });
  const [from, to] = [on(points[0]), on(points[n - 1])];
  const by = to.value - from.value;
  if (variance <= 0 || Math.abs(by) < step) return null;
  const size = (Math.abs(sign) - 1) / Math.sqrt(variance * likeness(points, (point) => on(point).value, 2));
  if (size <= Z) return null;
  const unit = Math.min(step, ROUND_TO);
  return { by: Math.round(by / unit) * unit, from, to, chance: beyond(size) };
}

/** The change of each of several things looked at together. Only those are kept that wouldn't come by chance among so many.
 * What has too few weeks for a change isn't one of them. */
export function trendsOf(all: Point[][]): (Trend | null)[] {
  const trends = all.map(trendOf);
  const told = telling(trends.map((trend) => trend?.chance ?? null), all.filter((points) => points.length >= LEAST_WEEKS).length);
  return trends.map((trend, i) => (told[i] ? trend : null));
}

/** How many out of how many, in one recorded week. */
export interface Part {
  week: number;
  some: number;
  all: number;
}
export const shareOf = (parts: Part[]) => parts.reduce((sum, { some }) => sum + some, 0) / parts.reduce((sum, { all }) => sum + all, 0);

/** The least difference between two shares worth telling. */
const LEAST_SHARE = 0.1;
const SHUFFLES = 2000;
/** The same chances each time, so the same records always say the same (mulberry32). */
function chances() {
  let state = 1;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

/** How often weeks dealt out at random over two periods would differ by at least as much as these do (a permutation test),
 * and how many times the usual difference this one is. Whole weeks are dealt, never single records, because those of one week resemble each other. */
export function chanceOf(now: Part[], before: Part[]): { chance: number; size: number } {
  const seen = Math.abs(shareOf(now) - shareOf(before)) - 1e-9;
  const deck = [...now, ...before];
  const next = chances();
  let asMuch = 0;
  let squares = 0;
  for (let n = 0; n < SHUFFLES; n++) {
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    const by = shareOf(deck.slice(0, now.length)) - shareOf(deck.slice(now.length));
    if (Math.abs(by) >= seen) asMuch++;
    squares += by * by;
  }
  return { chance: (asMuch + 1) / (SHUFFLES + 1), size: seen / Math.sqrt(squares / SHUFFLES) };
}

/** How much a share differs from one period to the next, and how often as much would come by chance. Null with fewer than 6 recorded weeks in either. */
function shareTest(now: Part[], before: Part[]): { by: number; chance: number } | null {
  if (Math.min(now.length, before.length) < LEAST_WEEKS) return null;
  const by = shareOf(now) - shareOf(before);
  if (Math.abs(by) < LEAST_SHARE) return { by, chance: 1 };
  const { chance, size } = chanceOf(now, before);
  const own = new Map([before, now].flatMap((parts) => parts.map((part) => [part.week, shareOf(parts)] as const)));
  const weeks = [...before, ...now].map(({ week, some, all }) => ({ week, value: some / all })).sort((a, b) => a.week - b.week);
  const alike = likeness(weeks, ({ week }) => own.get(week)!, 2);
  return { by, chance: Math.max(chance, beyond(size / Math.sqrt(alike))) };
}
const way = (by: number) => (by > 0 ? 1 : -1);

/** Whether a share went up (1) or down (-1) from one period to the next, or 0 when that is too little or could be chance.
 * Null with too few weeks to say. */
export function shareChange(now: Part[], before: Part[]): 1 | -1 | 0 | null {
  const test = shareTest(now, before);
  return test && (test.chance > 0.05 ? 0 : way(test.by));
}

/** The same for several things looked at together. Only those changes are told that wouldn't come by chance among so many. */
export function shareChanges(all: { now: Part[]; before: Part[] }[]): (1 | -1 | 0 | null)[] {
  const tests = all.map(({ now, before }) => shareTest(now, before));
  const told = telling(tests.map((test) => test?.chance ?? null), tests.filter(Boolean).length);
  return tests.map((test, i) => test && (told[i] ? way(test.by) : 0));
}

/** With more than this many, every way to turn them is too much to count. */
const COUNTED = 14;
/** Half a type is the least difference worth telling. */
const LEAST_TYPE = 0.5;
/** Whether something is higher (1) or lower (-1) in one part of a cycle than in another, from the difference in each cycle, or 0 when that is too little or could be chance.
 * Were there nothing to it, each difference could as well be the other way round. So all of them are turned in every way, and at most 5% may be as large (a sign-flip test). Null with fewer than 6 cycles. */
export function cycleChange(differences: number[]): 1 | -1 | 0 | null {
  const n = differences.length;
  if (n < LEAST_WEEKS) return null;
  const by = differences.reduce((sum, one) => sum + one, 0) / n;
  if (Math.abs(by) < LEAST_TYPE) return 0;
  const next = chances();
  const every = n <= COUNTED;
  const ways = every ? 2 ** n : SHUFFLES;
  let asMuch = every ? 0 : 1;
  for (let way = 0; way < ways; way++) {
    const turned = differences.reduce((sum, one, i) => sum + ((every ? (way >> i) & 1 : next() < 0.5) ? one : -one), 0) / n;
    if (Math.abs(turned) >= Math.abs(by) - 1e-9) asMuch++;
  }
  return asMuch / (every ? ways : ways + 1) > 0.05 ? 0 : by > 0 ? 1 : -1;
}

/** In how many cycles it clearly was so: that way, and by at least as much as is worth telling. */
export const clearlyIn = (differences: number[], change: 1 | -1) => differences.filter((one) => one * change >= LEAST_TYPE - 1e-9).length;

/** Out of fewer than this a percentage says more than there is to know, so the numbers themselves are told. */
export const LEAST_FOR_PERCENT = 10;

/** How many of all in whole percent. Each is rounded by itself, so it is always right even where a row of them adds up to 99 or 101.
 * An exact half goes to the even number, so two that make a whole still make 100. */
export function percentOf(n: number, all: number): number {
  const exact = all && (100 * n) / all;
  const whole = Math.floor(exact);
  return exact - whole === 0.5 ? whole + (whole % 2) : Math.round(exact);
}
