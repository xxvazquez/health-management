import { useMemo, useState } from "react";
import { some } from "../../../supabase/functions/_shared/records";
import { AREAS } from "../areas";
import { writeDone, type Done } from "../home/home";
import type { useHome } from "../home/useHome";
import { FEW, ShowAll } from "../parts/Button";
import { Card, type Folding } from "../parts/Card";
import { Columns, Footnote, named, Reading } from "../parts/Charts";
import { Quiet } from "../parts/Message";
import { lengthOf } from "../parts/period";
import { OwnPeriod, PeriodChoice } from "../parts/PeriodChoice";
import { Picture } from "../parts/pictures";
import { Section } from "../parts/Section";
import { Sheet } from "../parts/Sheet";
import { Told } from "../parts/Told";
import { pastDay } from "../time";
import { DaysRecorded } from "./DaysRecorded";
import { HowLong } from "./HowLong";
import { nameGroups, PAUSES } from "./marked";
import { DaysOfWeeks } from "./RoutineWeeks";
import { supplementsOf, supplementWeeks, type Taken } from "./supplements";
import { spanOfWeeks, type Weeks } from "./weeks";
import type { Choice } from "./WorkoutWeeks";

const PictureOf = ({ task }: Pick<Taken, "task">) => <Picture icon={task.icon ?? null} name={task.name} size={20} />;

/** "52 days", and apart from them what a sheet has without a day: "3 times on paper". */
const recorded = ({ dates, undated }: Taken) => [dates.length && some(dates.length, "day"), undated && `${some(undated, "time")} on paper`].filter(Boolean).join(", ");

/** The first and the last record there is, whatever the period. */
function FirstAndLast({ first, last, today }: Pick<Taken, "first" | "last"> & { today: string }) {
  const when = (one: Done) => (one.covers === "day" ? pastDay(one.date, today) : writeDone(one, today));
  return (
    <>
      <span>first {when(first)}</span>
      <span>last {when(last)}</span>
    </>
  );
}

/** One supplement: on which days, its first and last one, for how many days in a row, and on how many days there was more than one dose. */
function SupplementSheet({ one, start, weeks, choice, onClose }: { one: Taken; start: number; weeks: Weeks; choice: Choice; onClose: () => void }) {
  const { task, dates, points, rows, doses } = one;
  return (
    <Sheet title={task.name} icon={<PictureOf task={task} />} tone="supplements" onClose={onClose}>
      <OwnPeriod {...choice} />
      <Reading value={recorded(one) || "No record"} when={spanOfWeeks(weeks, start)}>
        <PeriodChoice {...choice} />
      </Reading>
      <Footnote>
        <FirstAndLast {...one} today={weeks.today} />
      </Footnote>
      {dates.length > 0 && <DaysOfWeeks dates={dates} points={points} start={start} weeks={weeks} />}
      {rows && (
        <HowLong heading="Days in a row" names={nameGroups(PAUSES)} numbers={rows.numbers} longest={rows.longest} today={weeks.today}>
          {rows.now && rows.now.from !== rows.longest.from && <Footnote>{`now ${some(rows.now.n, "day")}, since ${pastDay(rows.now.from, weeks.today)}`}</Footnote>}
        </HowLong>
      )}
      {doses.length > 1 && (
        <Section heading="Days by doses">
          <Columns label={doses.map((n, i) => `${some(i + 1, "dose")}: ${some(n, "day")}`).join(", ")} groups={doses.map((n) => (n ? [{ n }] : null))} names={named(doses.map((_, i) => some(i + 1, "dose")))} />
        </Section>
      )}
    </Sheet>
  );
}

/** On how many days each supplement was recorded, week by week, the one of most days first, with its first and last day. A week without any supplement is a gap.
 * There is never a rate of what was planned, since a day without a record is unknown. */
export function SupplementsWeeks({ supplements: { done, tasks }, weeks, choice, folding }: { supplements: ReturnType<typeof useHome>; weeks: Weeks; choice: Choice; folding: Folding }) {
  const [open, setOpen] = useState<string | null>(null);
  const [whole, setWhole] = useState(false);
  const start = weeks.count - lengthOf(choice.period, weeks.count);
  const all = useMemo(() => supplementsOf(done, tasks, weeks, start), [done, tasks, weeks, start]);
  const own = useMemo(() => supplementWeeks(done, weeks), [done, weeks]);
  const now = all.filter((one) => recorded(one));
  const earlier = all.filter((one) => !recorded(one));
  const shown = whole ? now : now.slice(0, FEW);
  const named = shown.findLast(({ dates }) => dates.length);
  const opened = all.find(({ task }) => task.id === open);
  const row = (one: Taken) => (
    <Told key={one.task.id} id={one.task.id} icon={<PictureOf task={one.task} />} name={one.task.name} value={recorded(one)} note={<FirstAndLast {...one} today={weeks.today} />} onOpen={() => setOpen(one.task.id)}>
      {one.dates.length > 0 && <DaysRecorded small dates={one.dates} points={one.points} start={start} weeks={own} named={one === named} />}
    </Told>
  );
  return (
    <Card title={AREAS.supplements.name} icon={AREAS.supplements.icon} tone="supplements" {...folding}>
      {!all.length && <Quiet>No supplements recorded</Quiet>}
      {now.length > 0 && (
        <Section heading="Days recorded" keep="trends supplements" end={<ShowAll count={now.length} whole={whole} onTurn={setWhole} />}>
          {shown.map(row)}
          <Footnote>A day without a record is unknown</Footnote>
        </Section>
      )}
      {earlier.length > 0 && (
        <Section heading="Not recorded in these weeks" keep="trends supplements earlier">
          {earlier.map(row)}
        </Section>
      )}
      {opened && <SupplementSheet key={open} one={opened} start={start} weeks={own} choice={choice} onClose={() => setOpen(null)} />}
    </Card>
  );
}
