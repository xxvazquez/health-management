import { useMemo, useState, type ReactNode } from "react";
import { some } from "../../../supabase/functions/_shared/records";
import { AREAS } from "../areas";
import { FEW, ShowAll } from "../parts/Button";
import { Card, type Folding } from "../parts/Card";
import { Amounts, Footnote, Reading } from "../parts/Charts";
import { Quiet } from "../parts/Message";
import { lengthOf } from "../parts/period";
import { OwnPeriod, PeriodChoice } from "../parts/PeriodChoice";
import { Section } from "../parts/Section";
import { Shares } from "../parts/Shares";
import { Sheet } from "../parts/Sheet";
import { Told } from "../parts/Told";
import { pastDay } from "../time";
import type { SymptomCard } from "../symptoms/symptoms";
import { SymptomIcon } from "../symptoms/SymptomIcon";
import { CALLED, useSymptoms } from "../symptoms/useSymptoms";
import { FeltWeeks } from "./FeltWeeks";
import { HowLong } from "./HowLong";
import { ALL_CYCLES, daysBefore, daysFrom, LEAST_DAYS, markedOf, nameGroups, PAUSES, PHASES_NOTE, ROWS, type Marked, type Part, type Rhythm } from "./marked";
import { LEAST_FOR_DAYS } from "./routines";
import { ByWeekday, DaysOfWeeks } from "./RoutineWeeks";
import { DaysRecorded } from "./DaysRecorded";
import { PHASES } from "./stools";
import { recordedFrom, spanOf, type Weeks } from "./weeks";
import type { Choice } from "./WorkoutWeeks";

const CHANGES = { [1]: "Recorded more often", [-1]: "Recorded less often", [0]: "No clear difference" };
const outOf = ({ n, all }: Part) => `${n} of ${some(all, "day")}`;

/** The days on which something was recorded, out of all of a time. */
function PartBar({ name, n, all }: Part & { name: ReactNode }) {
  const end = `of ${some(all, "day")}`;
  return <Shares name={name} value={n} end={end} says={`${n} ${end}`} slices={[{ tone: "t-marked", n }, { tone: "t-rest", n: all - n }]} />;
}

const between = ({ low, high }: Rhythm["rows"]) => (low === high ? some(low, "day") : `${low}–${high} days`);
/** One of them: on which days, beside the time before, how it comes and goes, and on which weekdays and in which phase of the cycle. */
function MarkedSheet({ one, which, span, all, before, start, weeks, choice, onClose }: { one: Marked; which: SymptomCard; span: string; all: number; before: string; start: number; weeks: Weeks; choice: Choice; onClose: () => void }) {
  const { days, rhythm, weekdays } = one;
  const last = days.at(-1);
  return (
    <Sheet title={one.name} icon={<SymptomIcon name={one.name} size={20} />} tone={which} onClose={onClose}>
      <OwnPeriod {...choice} />
      <Reading value={outOf({ n: days.length, all })} when={last && `last ${pastDay(last, weeks.today)}`}>
        <PeriodChoice {...choice} />
      </Reading>
      <DaysOfWeeks dates={days} points={one.points} start={start} weeks={weeks} />
      {one.before && (
        <Section heading="Now and before">
          {one.change !== null && <Reading value={CHANGES[one.change]} />}
          <PartBar name={span} n={days.length} all={all} />
          <PartBar name={before} {...one.before} />
        </Section>
      )}
      {rhythm && (
        <>
          <HowLong heading="Days in a row" value={between(rhythm.rows)} names={nameGroups(ROWS)} {...rhythm.rows} today={weeks.today} />
          <HowLong heading="Days without a record between" value={between(rhythm.pauses)} names={nameGroups(PAUSES)} {...rhythm.pauses} today={weeks.today} />
        </>
      )}
      {weekdays.weeks >= LEAST_FOR_DAYS && <ByWeekday days={weekdays.days} out={weekdays.weeks}>out of {some(weekdays.weeks, "earlier week")}</ByWeekday>}
      {one.phases && (
        <Section heading="With your cycle" end={<small>{ALL_CYCLES}</small>}>
          {one.phases.map((part, i) => {
            const { phase, name } = PHASES[i];
            return part.all < LEAST_DAYS ? <Shares key={phase} name={name} end="too few" says="Too few to say" slices={[]} /> : <PartBar key={phase} name={name} {...part} />;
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
  const dates = [...byDay.keys()];
  const { from, all } = daysFrom(dates, weeks, start);
  const earlier = daysBefore(dates, weeks, start);
  /** The days with any of them. */
  const anyIn = (first: string, last: string) => dates.filter((date) => date >= first && date <= last && symptoms.some(({ id, on }) => on && byDay.get(date)!.has(id))).length;
  /** Days before the first record of this card have no mark. */
  const own = recordedFrom(weeks, dates);
  const shown = whole ? marked : marked.slice(0, FEW);
  const opened = marked.find(({ id }) => id === open);
  return (
    <Card title={AREAS[which].name} icon={AREAS[which].icon} tone={which} {...folding}>
      {which === "feelings" && <FeltWeeks period={period} weeks={weeks} start={start} choice={choice} />}
      {which === "symptoms" && !marked.length && <Quiet>No symptoms recorded in these weeks</Quiet>}
      {marked.length > 0 && (
        <Section heading={`Days with ${CALLED[which].many}`} keep={`trends ${which}`} end={<ShowAll count={marked.length} whole={whole} onTurn={setWhole} />}>
          <Amounts>
            <Reading value={outOf({ n: anyIn(from, weeks.today), all })} when={earlier ? `with any, ${anyIn(earlier.from, earlier.to)} of ${earlier.all} before` : "with any"} />
          </Amounts>
          {shown.map(({ id, name, points, days, before, change }, i) => (
            <Told key={id} id={id} icon={<SymptomIcon name={name} size={20} />} name={name} value={outOf({ n: days.length, all })} note={before && `${change ? `${CHANGES[change]}, ` : ""}${before.n} of ${before.all} before`} onOpen={() => setOpen(id)}>
              <DaysRecorded small dates={days} points={points} start={start} weeks={own} named={i === shown.length - 1} />
            </Told>
          ))}
          <Footnote>A day without a record is unknown</Footnote>
        </Section>
      )}
      {opened && <MarkedSheet key={open} one={opened} which={which} span={spanOf(from, weeks.today, weeks.today)} all={all} before={earlier ? spanOf(earlier.from, earlier.to, weeks.today) : ""} start={start} weeks={own} choice={choice} onClose={() => setOpen(null)} />}
    </Card>
  );
}
