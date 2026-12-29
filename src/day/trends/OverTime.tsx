import { useState } from "react";
import { AREAS } from "../areas";
import { Amounts, Footnote, Reading } from "../parts/Charts";
import { Icon } from "../parts/icons";
import { Row, Tile } from "../parts/Row";
import { Section } from "../parts/Section";
import { Sheet } from "../parts/Sheet";
import { Tide } from "../parts/Tide";
import { clockIn, face, TYPES, typeText, type Stool } from "../stool/stool";
import { TypeIcon } from "../stool/stoolIcons";
import { addDays, monthName, pastDay, pastDays, shortMonth } from "../time";
import { kindsOf, stoolsIn, tenths } from "./StoolSections";
import { middleHalf, namesOf, NORMAL, type Seen, type Stretch } from "./stools";

/** A day, "Sept" for a whole month, or else the first and last day. */
function spanOf(first: string, last: string, today: string): string {
  if (first === last) return pastDay(first, today);
  const month = first.slice(0, 7);
  if (!first.endsWith("-01") || !last.startsWith(month) || addDays(last, 1).startsWith(month)) return pastDays(first, last, today);
  return month.slice(0, 4) === today.slice(0, 4) ? shortMonth(month) : monthName(month);
}

/** "9 hard, 7 usual, 2 loose", without a kind there is none of. */
function saysOf(stools: Seen[]): string {
  const [one, two, usual, loose] = kindsOf(stools).map(({ n }) => n);
  const parts = [`${tenths(one + two)} hard`, `${tenths(usual)} usual`, `${tenths(loose)} loose`].filter((part) => !part.startsWith("0 "));
  return parts.join(", ") || "no stools";
}

/** Where the middle half of the stools lay among the types, day by day, week by week or month by month. The one that is chosen opens to its stools. */
export function OverTime({ stretches, today, onOpen }: { stretches: Stretch[]; today: string; onOpen: (stool: Stool) => void }) {
  const [picked, setChosen] = useState(stretches.length - 1);
  const [open, setOpen] = useState(false);
  const chosen = Math.min(picked, stretches.length - 1);
  const { first, last, stools } = stretches[chosen];
  const when = spanOf(first, last, today);
  const says = saysOf(stools);
  return (
    <Section heading="Over time" keep="trends time">
      <button className="to-record" disabled={!stools.length} aria-label={`${when}, ${says}. Show them`} onClick={() => setOpen(true)}>
        <Reading value={when} when={says}>
          {stools.length > 0 && <Icon name="next" size={16} />}
        </Reading>
      </button>
      <Tide label="Stool over time" steps={TYPES.length} good={NORMAL} ranges={stretches.map(({ stools }) => middleHalf(stools))} names={namesOf(stretches)} chosen={chosen} says={`${when}, ${says}`} onChoose={setChosen} />
      <Footnote>
        <span>Middle half of the stools</span>
        <span>Normal {NORMAL.join("–")}</span>
      </Footnote>
      {open && (
        <Sheet title={when} icon={AREAS.stool.icon} tone="stool" onClose={() => setOpen(false)}>
          <Amounts>
            <Reading value={stoolsIn(stools.length)} when={says} />
          </Amounts>
          {stools.map(({ stool }) => (
            <Row key={stool.id} picture={<Tile icon={<TypeIcon type={face(stool)} size={20} />} />} name={typeText(stool)} note={`${pastDay(stool.date, today)}, ${clockIn(stool)}`} end={<Icon name="next" size={16} />} onClick={() => onOpen(stool)} />
          ))}
        </Sheet>
      )}
    </Section>
  );
}
