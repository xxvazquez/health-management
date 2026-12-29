"use client";

import { useWide } from "./Charts";
import { ROOM, Titled, Whole, type Slice } from "./Shares";

/** Some records split into their kinds, with what they are about and how many there are. */
export interface Split {
  name: string;
  end: string;
  /** Read aloud. */
  says: string;
  /** Every kind, in the same order in both, also one without records. */
  slices: Slice[];
}

/** How high a bar and the bands between the two are, and the white between two kinds. */
const BAR = 27;
const BAND = 52;
const GAP = 2;

/** Where each kind begins and ends in a bar this wide. */
function placesOf(slices: Slice[], wide: number) {
  const all = slices.reduce((sum, { n }) => sum + n, 0);
  return slices.map(({ n }, i) => {
    const before = slices.slice(0, i).reduce((sum, slice) => sum + slice.n, 0);
    const [left, right] = [(before / all) * wide, ((before + n) / all) * wide];
    // No white at the two ends of the bar.
    const from = left + (before > 0 ? GAP / 2 : 0);
    return { from, to: Math.max(from, right - (before + n < all ? GAP / 2 : 0)), share: n / all };
  });
}

/** Two times one above the other, each split into its kinds. A band joins the same kind in both, so it shows which grew and which shrank. */
export function Flow({ above, below }: { above: Split; below: Split }) {
  const [box, wide] = useWide<HTMLDivElement>();
  const [top, bottom] = [above, below].map(({ slices }) => placesOf(slices, wide));
  const [start, end, middle] = [BAR, BAR + BAND, BAR + BAND / 2];
  const bars = [
    { split: above, places: top, y: 0 },
    { split: below, places: bottom, y: end },
  ];
  return (
    <Whole look="flow">
      <Titled name={<small>{above.name}</small>} end={above.end} />
      <div ref={box}>
        <svg width={wide} height={end + BAR} role="img" aria-label={`${above.name}: ${above.says}. ${below.name}: ${below.says}`}>
          {above.slices.map(({ tone, quiet }, i) => {
            const [a, b] = [top[i], bottom[i]];
            return (
              <g key={tone} className={quiet ? `${tone} behind` : tone}>
                <path d={`M${a.from} ${start}C${a.from} ${middle} ${b.from} ${middle} ${b.from} ${end}H${b.to}C${b.to} ${middle} ${a.to} ${middle} ${a.to} ${start}Z`} />
                {bars.map(({ split, places, y }) => {
                  const { from, to, share } = places[i];
                  return (
                    to > from && (
                      <g key={y}>
                        <rect x={from} y={y} width={to - from} height={BAR} />
                        {share >= ROOM && !quiet && (
                          <text x={(from + to) / 2} y={y + BAR / 2} dy=".36em" textAnchor="middle">
                            {split.slices[i].text}
                          </text>
                        )}
                      </g>
                    )
                  );
                })}
              </g>
            );
          })}
        </svg>
      </div>
      <Titled name={<small>{below.name}</small>} end={below.end} />
    </Whole>
  );
}
