import { useState } from "react";
import { AREAS } from "../areas";
import { Amounts, Reading } from "../parts/Charts";
import { Icon } from "../parts/icons";
import { Row, Tile } from "../parts/Row";
import { Section } from "../parts/Section";
import { Sheet } from "../parts/Sheet";
import { Tide } from "../parts/Tide";
import { clockIn, face, typeText, type Stool } from "../stool/stool";
import { TypeIcon } from "../stool/stoolIcons";
import { addDays, monthName, pastDay, pastDays, shortMonth } from "../time";
import { kindsOf, stoolsIn, tenths } from "./StoolSections";
import { namesOf, type Kind, type Seen, type Stretch } from "./stools";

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

/** Usual ones above a line, hard and loose ones below, day by day, week by week or month by month. The one that is chosen opens to its stools. */
export function OverTime({ stretches, today, only, onOpen }: { stretches: Stretch[]; today: string; only: Kind | null; onOpen: (stool: Stool) => void }) {
  const [picked, setChosen] = useState(stretches.length - 1);
  const [open, setOpen] = useState(false);
  const chosen = Math.min(picked, stretches.length - 1);
  const { first, last, stools } = stretches[chosen];
  const when = spanOf(first, last, today);
  const says = saysOf(stools);
  const reaches = stretches.map(({ stools }) => {
    const [one, two, usual, loose] = kindsOf(stools).map((kind) => ({ ...kind, quiet: only !== null && kind.tone !== `t-${only}` }));
    return { above: [usual], below: [two, one, loose] };
  });
  return (
    <Section heading="Over time" keep="trends time">
      <button className="to-record" disabled={!stools.length} aria-label={`${when}, ${says}. Show them`} onClick={() => setOpen(true)}>
        <Reading value={when} when={says}>
          {stools.length > 0 && <Icon name="next" size={16} />}
        </Reading>
      </button>
      <Tide label="Stool over time" reaches={reaches} words={["Usual", "Hard and loose"]} names={namesOf(stretches)} joined={first !== last} chosen={chosen} says={`${when}, ${says}`} onChoose={setChosen} />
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
