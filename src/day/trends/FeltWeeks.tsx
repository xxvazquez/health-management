import { useMemo, useState } from "react";
import { useData } from "@/data/DataProvider";
import { some } from "../../../supabase/functions/_shared/records";
import { Footnote, Reading } from "../parts/Charts";
import { Flow } from "../parts/Flow";
import { Quiet } from "../parts/Message";
import { OwnPeriod, PeriodChoice } from "../parts/PeriodChoice";
import { Section } from "../parts/Section";
import { Shares, Split } from "../parts/Shares";
import { Sheet } from "../parts/Sheet";
import { Told } from "../parts/Told";
import { FeelingIcon } from "../symptoms/SymptomIcon";
import { monthName, shortMonth } from "../time";
import { ALL_CYCLES, daysIn, feltOf, LEAST_DAYS, LEVELS, PHASES_NOTE, type Felt, type Levels } from "./marked";
import { PHASES } from "./stools";
import { beginOf, spanOf, type Weeks } from "./weeks";
import type { Choice } from "./WorkoutWeeks";

const MEANS = "From light to dark: low 1–2, middle 3, high 4–5";

const slices = (levels: Levels) => LEVELS.map(({ tone }, i) => ({ tone, n: levels[i], text: `${levels[i]}` }));
const says = (levels: Levels) => LEVELS.map(({ name }, i) => `${levels[i]} ${name}`).join(", ");
const splitOf = (levels: Levels) => ({ end: some(daysIn(levels), "day"), says: says(levels), slices: slices(levels) });
const Bar = ({ name, levels }: { name: string; levels: Levels }) => <Shares name={name} end={some(daysIn(levels), "day")} says={`${name}: ${says(levels)}`} slices={slices(levels)} tall />;

/** The answers to one question, month by month and in each phase of the cycle. */
function FeltSheet({ felt, weeks, start, choice, onClose }: { felt: Felt; weeks: Weeks; start: number; choice: Choice; onClose: () => void }) {
  return (
    <Sheet title={felt.name} icon={<FeelingIcon feeling={felt.id} size={20} />} tone="feelings" onClose={onClose}>
      <OwnPeriod {...choice} />
      <Reading value={some(daysIn(felt.levels), "day")} when="with an answer">
        <PeriodChoice {...choice} />
      </Reading>
      {felt.before ? (
        <Flow above={{ ...splitOf(felt.levels), name: spanOf(beginOf(weeks, start), weeks.today, weeks.today) }} below={{ ...splitOf(felt.before.levels), name: spanOf(felt.before.from, felt.before.to, weeks.today) }} />
      ) : (
        <Shares says={says(felt.levels)} slices={slices(felt.levels)} tall />
      )}
      <Footnote>{MEANS}</Footnote>
      {felt.months.length > 1 && (
        <Section heading="Month by month">
          {felt.months.map(({ month, levels }) => (
            <Bar key={month} name={(felt.months.length > 12 ? monthName : shortMonth)(month)} levels={levels} />
          ))}
        </Section>
      )}
      {felt.phases && (
        <Section heading="With your cycle" end={<small>{ALL_CYCLES}</small>}>
          {felt.phases.map((levels, i) => (daysIn(levels) < LEAST_DAYS ? <Shares key={PHASES[i].phase} name={PHASES[i].name} end="too few" says="Too few to say" slices={[]} /> : <Bar key={PHASES[i].phase} name={PHASES[i].name} levels={levels} />))}
          <Footnote>{PHASES_NOTE}</Footnote>
        </Section>
      )}
    </Sheet>
  );
}

/** How often each number of How you feel was low, in the middle or high, out of the days with an answer, and never an average. */
export function FeltWeeks({ period, weeks, start, choice }: { period: string[]; weeks: Weeks; start: number; choice: Choice }) {
  const [open, setOpen] = useState<string | null>(null);
  const checkins = useData().rows("checkins");
  const felt = useMemo(() => feltOf(checkins, period, weeks, start), [checkins, period, weeks, start]);
  const opened = felt.find(({ id }) => id === open);
  if (!felt.length) return <Quiet>No mood, energy or overwhelm recorded in these weeks</Quiet>;
  return (
    <Section heading="Mood, energy and overwhelm" keep="trends felt">
      {felt.map(({ id, name, levels }) => (
        <Told key={id} id={id} icon={<FeelingIcon feeling={id} size={20} />} name={name} value={some(daysIn(levels), "day")} onOpen={() => setOpen(id)}>
          <Split says={says(levels)} slices={slices(levels)} tall />
        </Told>
      ))}
      <Footnote>{MEANS}</Footnote>
      {opened && <FeltSheet key={open} felt={opened} weeks={weeks} start={start} choice={choice} onClose={() => setOpen(null)} />}
    </Section>
  );
}
