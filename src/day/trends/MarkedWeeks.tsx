import { useMemo, useState } from "react";
import { some } from "../../../supabase/functions/_shared/records";
import { AREAS } from "../areas";
import { FEW, ShowAll } from "../parts/Button";
import { Card, type Folding } from "../parts/Card";
import { Footnote, Reading } from "../parts/Charts";
import { Quiet } from "../parts/Message";
import { lengthOf } from "../parts/period";
import { OwnPeriod, PeriodChoice } from "../parts/PeriodChoice";
import { Section } from "../parts/Section";
import { Shares } from "../parts/Shares";
import { Sheet } from "../parts/Sheet";
import { Told } from "../parts/Told";
import type { SymptomCard } from "../symptoms/symptoms";
import { SymptomIcon } from "../symptoms/SymptomIcon";
import { CALLED, useSymptoms } from "../symptoms/useSymptoms";
import { FeltWeeks } from "./FeltWeeks";
import { daysFrom, LEAST_DAYS, markedOf, PHASES_NOTE, type Marked } from "./marked";
import { DaysOfWeeks } from "./RoutineWeeks";
import { isDayByDay, DaysRecorded } from "./DaysRecorded";
import { PHASES } from "./stools";
import { lastOf, recordedFrom, UNTIL_TODAY, type Weeks } from "./weeks";
import type { Choice } from "./WorkoutWeeks";


/** One of them, on how many days of each week, and of each phase of the cycle. */
function MarkedSheet({ one, which, out, start, last, weeks, choice, onClose }: { one: Marked; which: SymptomCard; out: string; start: number; last: number; weeks: Weeks; choice: Choice; onClose: () => void }) {
  return (
    <Sheet title={one.name} icon={<SymptomIcon name={one.name} size={20} />} tone={which} onClose={onClose}>
      <OwnPeriod {...choice} />
      <Reading value={`${one.days.length} ${out}`}>
        <PeriodChoice {...choice} />
      </Reading>
      <DaysOfWeeks dates={one.days} points={one.points} start={start} last={last} weeks={weeks} />
      {one.phases && (
        <Section heading="With your cycle">
          {one.phases.map(({ n, all }, i) => {
            const { phase, name } = PHASES[i];
            if (all < LEAST_DAYS) return <Shares key={phase} name={name} end="too few" says="Too few to say" slices={[]} />;
            const end = `of ${some(all, "day")}`;
            return <Shares key={phase} name={name} value={n} end={end} says={`${name}, ${n} ${end}`} slices={[{ tone: "t-marked", n }, { tone: "t-rest", n: all - n }]} />;
          })}
          <Footnote>{PHASES_NOTE}</Footnote>
        </Section>
      )}
    </Sheet>
  );
}

/** On how many days each symptom or feeling was recorded, week by week, the one of most days first. A day without one is unknown, so there is never a change for better or worse. How you feel begins with its numbers. */
export function MarkedWeeks({ which, period, weeks, choice, folding }: { which: SymptomCard; period: string[]; weeks: Weeks; choice: Choice; folding: Folding }) {
  const [open, setOpen] = useState<string | null>(null);
  const [whole, setWhole] = useState(false);
  const { symptoms, byDay } = useSymptoms(which);
  const start = weeks.count - lengthOf(choice.period, weeks.count);
  const marked = useMemo(() => markedOf(symptoms, byDay, period, weeks, start), [symptoms, byDay, period, weeks, start]);
  const out = `of ${some(daysFrom([...byDay.keys()], weeks, start).all, "day")}`;
  const last = Math.max(weeks.count - 1, ...marked.map(({ points }) => lastOf(points, weeks)));
  /** Days before the first record of this card have no mark. */
  const own = recordedFrom(weeks, [...byDay.keys()]);
  const shown = whole ? marked : marked.slice(0, FEW);
  const opened = marked.find(({ id }) => id === open);
  return (
    <Card title={AREAS[which].name} icon={AREAS[which].icon} tone={which} {...folding}>
      {which === "feelings" && <FeltWeeks period={period} weeks={weeks} start={start} choice={choice} />}
      {which === "symptoms" && !marked.length && <Quiet>No symptoms recorded in these weeks</Quiet>}
      {marked.length > 0 && (
        <Section heading={`Days with ${CALLED[which].many}`} keep={`trends ${which}`} end={<ShowAll count={marked.length} whole={whole} onTurn={setWhole} />}>
          {shown.map(({ id, name, points, days }, i) => (
            <Told key={id} id={id} icon={<SymptomIcon name={name} size={20} />} name={name} value={`${days.length} ${out}`} onOpen={() => setOpen(id)}>
              <DaysRecorded small dates={days} points={points} start={start} last={last} weeks={own} named={i === shown.length - 1} />
            </Told>
          ))}
          <Footnote>A day without a record is unknown</Footnote>
          {last === weeks.count && !isDayByDay(weeks, start) && <Footnote>{UNTIL_TODAY}</Footnote>}
        </Section>
      )}
      {opened && <MarkedSheet key={open} one={opened} which={which} out={out} start={start} last={last} weeks={own} choice={choice} onClose={() => setOpen(null)} />}
    </Card>
  );
}
