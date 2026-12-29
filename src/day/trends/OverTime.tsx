import { useState } from "react";
import { AREAS } from "../areas";
import { Amounts, Columns, Footnote, named, Reading } from "../parts/Charts";
import { Icon } from "../parts/icons";
import { Legend } from "../parts/Legend";
import { Points, type Point } from "../parts/Points";
import { Row, Tile } from "../parts/Row";
import { Section } from "../parts/Section";
import { Sheet } from "../parts/Sheet";
import { Stacks } from "../parts/Stacks";
import { band, clockIn, face, TYPES, typeText, type Stool } from "../stool/stool";
import { TypeIcon } from "../stool/stoolIcons";
import { addDays, monthName, pastDay, pastDays, shortMonth } from "../time";
import { kindsOf, stoolsIn, tenths } from "./StoolSections";
import { amountOfType, COLOURS, namesOf, type Kind, type Seen, type Stretch } from "./stools";

/** A day, "Sept" for a whole month, or else the first and last day. */
function spanOf(first: string, last: string, today: string): string {
  if (first === last) return pastDay(first, today);
  const month = first.slice(0, 7);
  if (!first.endsWith("-01") || !last.startsWith(month) || addDays(last, 1).startsWith(month)) return pastDays(first, last, today);
  return month.slice(0, 4) === today.slice(0, 4) ? shortMonth(month) : monthName(month);
}

/** "9 hard, 7 normal, 2 loose", without a kind there is none of. */
const saysOf = (stools: Seen[]) =>
  kindsOf(stools)
    .filter(({ n }) => n > 0)
    .map(({ kind, n }) => `${tenths(n)} ${kind}`)
    .join(", ") || "no stools";

/** The kinds of a bar from the bottom up: normal first, so that it can be compared from bar to bar, or the one that is looked at. */
function barOf(stools: Seen[], only: Kind | null) {
  const [hard, normal, loose] = kindsOf(stools).map((kind) => ({ ...kind, quiet: only !== null && kind.tone !== `t-${only}` }));
  return [normal, hard, loose].sort((a, b) => Number(a.quiet) - Number(b.quiet));
}

/** The types of each stool, on its day. The two of one stand in the order that keeps the line short. */
function pointsOf(stretches: Stretch[]): Point[] {
  let last = 0;
  return stretches.flatMap(({ stools }, at) =>
    stools.map(({ stool }) => {
      const steps = [...stool.bristol_scores].sort((a, b) => a - b);
      if (last && Math.abs(steps.at(-1)! - last) < Math.abs(steps[0] - last)) steps.reverse();
      last = steps.at(-1)!;
      return { at, steps };
    }),
  );
}

/** Every stool day by day, or how many there were of each kind week by week or month by month. What is chosen opens to its stools. */
export function OverTime({ stretches, today, only, onOnly, onOpen }: { stretches: Stretch[]; today: string; only: Kind | null; onOnly: (kind: Kind) => void; onOpen: (stool: Stool) => void }) {
  const [picked, setChosen] = useState(stretches.length - 1);
  const [open, setOpen] = useState(false);
  const chosen = Math.min(picked, stretches.length - 1);
  const { first, last, stools } = stretches[chosen];
  const when = spanOf(first, last, today);
  const says = saysOf(stools);
  const types = TYPES.map((type) => amountOfType(stools, type));
  // A single day has little to stack.
  const byDay = stretches.every(({ first, last }) => first === last);
  const graph = { label: "Stool over time", names: namesOf(stretches), chosen, says: `${when}, ${says}`, onChoose: setChosen };
  return (
    <Section heading="Over time" keep="trends time">
      <button className="to-record" disabled={!stools.length} aria-label={`${when}, ${says}. Show them`} onClick={() => setOpen(true)}>
        <Reading value={when} when={says}>
          {stools.length > 0 && <Icon name="next" size={16} />}
        </Reading>
      </button>
      <Legend label="Show only, over time" kinds={COLOURS} chosen={(one) => one === only} onPick={onOnly} />
      {byDay ? <Points {...graph} steps={TYPES.length} count={stretches.length} points={pointsOf(stretches)} toneOf={(type) => (only && band(type) !== only ? `t-${band(type)} behind` : `t-${band(type)}`)} /> : <Stacks {...graph} bars={stretches.map(({ stools }) => barOf(stools, only))} />}
      <Footnote>{byDay ? "Every stool, by its type" : "Stools"}</Footnote>
      {open && (
        <Sheet title={when} icon={AREAS.stool.icon} tone="stool" onClose={() => setOpen(false)}>
          <Amounts>
            <Reading value={stoolsIn(stools.length)} when={says} />
            {stools.length > 1 && <Columns label={types.map((n, i) => `Type ${TYPES[i]}: ${tenths(n)}`).join(", ")} groups={types.map((n) => (n ? [{ n: Number(tenths(n)) }] : null))} names={named(TYPES.map((type) => `${type}`))} />}
          </Amounts>
          {stools.map(({ stool }) => (
            <Row key={stool.id} picture={<Tile icon={<TypeIcon type={face(stool)} size={20} />} />} name={typeText(stool)} note={`${pastDay(stool.date, today)}, ${clockIn(stool)}`} end={<Icon name="next" size={16} />} onClick={() => onOpen(stool)} />
          ))}
        </Sheet>
      )}
    </Section>
  );
}
