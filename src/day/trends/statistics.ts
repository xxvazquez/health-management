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
}

const middle = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const half = sorted.length >> 1;
  return sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
};

/** 95% of a normal distribution lies within this many standard deviations. */
const Z = 1.96;
export const LEAST_WEEKS = 6;
const ROUND_TO = 0.5;

/** The change over all the points: the middle of the slopes between every two of them (Theil-Sen), which one
 * easy or missed week can't move. Null unless it is at least one step of the values and wouldn't come by
 * chance (Mann-Kendall, 5%), from 6 recorded weeks on. Weeks without a record are left out.
 * Averages have no steps, so for them the `least` change worth telling is given. */
export function trendOf(points: Point[], least?: number): Trend | null {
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
  const step = least ?? Math.min(...values.slice(1).map((value, i) => value - values[i]));
  const ties = [...times.values()].reduce((sum, k) => sum + k * (k - 1) * (2 * k + 5), 0);
  const variance = (n * (n - 1) * (2 * n + 5) - ties) / 18;

  const slope = middle(slopes);
  const start = middle(points.map(({ week, value }) => value - slope * week));
  const on = ({ week }: Point): Point => ({ week, value: start + slope * week });
  const [from, to] = [on(points[0]), on(points[n - 1])];
  const by = to.value - from.value;
  if (variance <= 0 || Math.abs(by) < step || (Math.abs(sign) - 1) / Math.sqrt(variance) <= Z) return null;
  const unit = Math.min(step, ROUND_TO);
  return { by: Math.round(by / unit) * unit, from, to };
}
