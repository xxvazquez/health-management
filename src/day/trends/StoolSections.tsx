import { useMemo, useState } from "react";
import { Word } from "../parts/Button";
import { Amounts, Columns, Footnote, Reading } from "../parts/Charts";
import { Line } from "../parts/Row";
import { Section } from "../parts/Section";
import { Shares, type Slice } from "../parts/Shares";
import type { Naming, Stool } from "../stool/stool";
import { pastDay, pastDays } from "../time";
import { cycleChange, LEAST_FOR_PERCENT, percentages } from "./statistics";
import { cyclesOf, forDoctor, KINDS, marksOf, MINUTES, minutesOf, PHASES, type Kind, type Seen } from "./stools";
import { datesOf, type Weeks } from "./weeks";

export const stoolsIn = (n: number) => `${n} ${n === 1 ? "stool" : "stools"}`;
const timesOf = (n: number) => (n === 1 ? "once" : `${n} times`);

/** How many of these are of each kind, from hard to loose. */
export function kindsOf(all: Seen[]): (Slice & { name: string; text: string })[] {
  const numbers = KINDS.map(({ band }) => all.filter(({ kind }) => kind === band).length);
  const percents = percentages(numbers);
  return KINDS.map(({ band, name, types }, i) => ({ tone: `t-${band}`, name: `${name} ${types}`, n: numbers[i], text: all.length < LEAST_FOR_PERCENT ? `${numbers[i]}` : `${percents[i]}%` }));
}

/** Some stools as one bar, split into their kinds. With `only` the others step back, and it says how many there are of that one. */
export function KindsBar({ name, all, only }: { name: string; all: Seen[]; only: Kind | null }) {
  const kinds = kindsOf(all);
  const some = kinds.find(({ tone }) => tone === `t-${only}`);
  const end = some ? `${some.n} of ${stoolsIn(all.length)}` : stoolsIn(all.length);
  return <Shares name={name} end={end} says={(some ? [some] : kinds).map(({ name, text }) => `${text} ${name.toLowerCase()}`).join(", ")} slices={kinds.map((kind) => ({ ...kind, quiet: some && kind !== some }))} tall />;
}

/** The last few days something happened, and how many there were before. */
const FEW_DAYS = 3;
function daysText(days: string[], today: string) {
  const last = days.slice(0, FEW_DAYS).map((day) => pastDay(day, today));
  const more = days.length - last.length;
  return more ? `${last.join(", ")} and ${more} before` : last.join(" and ").replace(/ and (?=.* and )/, ", ");
}

/** What a doctor would want to know. Nothing stands here when there is nothing to tell. */
export function ForDoctor({ stools, weeks }: { stools: Stool[]; weeks: Weeks }) {
  const { start, hard, blood, both } = useMemo(() => forDoctor(stools, weeks), [stools, weeks]);
  if (!hard && !blood.length && !both.length) return null;
  return (
    <Section heading="Worth telling a doctor">
      {hard && (
        <Line>
          <span>
            {hard.some} of {stoolsIn(hard.all)} were hard
            <small>{datesOf(weeks, start, weeks.count - 1)}. More than 1 in 4 is a sign of constipation</small>
          </span>
        </Line>
      )}
      {blood.length > 0 && (
        <Line>
          <span>
            Blood, {timesOf(blood.length)}
            <small>{daysText(blood, weeks.today)}. A doctor should always know</small>
          </span>
        </Line>
      )}
      {both.length > 0 && (
        <Line>
          <span>
            Hard and loose in one stool, {timesOf(both.length)}
            <small>{daysText(both, weeks.today)}. Loose stool can pass around a hard one that is stuck</small>
          </span>
        </Line>
      )}
    </Section>
  );
}

/** A phase with stools on fewer days than this says too little. */
const LEAST_DAYS = 7;
/** The kinds of stool in each phase, over all finished cycles there are: a few would say too little. */
export function ByCycle({ all, period, today, only }: { all: Seen[]; period: string[]; today: string; only: Kind | null }) {
  const { phases, differences, first, last } = useMemo(() => cyclesOf(all, period), [all, period]);
  const change = useMemo(() => cycleChange(differences), [differences]);
  if (change === null) return null;
  const alike = differences.filter((one) => Math.sign(one) === change).length;
  return (
    <Section heading="With your cycle">
      {change !== 0 && <Reading value={change < 0 ? "Harder before your period" : "Softer before your period"} when={`${alike} of ${differences.length} cycles`} />}
      {PHASES.map(({ phase, name }) => (new Set(phases[phase].map(({ stool }) => stool.date)).size < LEAST_DAYS ? <Shares key={phase} name={name} end="too few" says="Too few to say" slices={[]} /> : <KindsBar key={phase} name={name} all={phases[phase]} only={only} />))}
      <Footnote>Finished cycles, {pastDays(first, last, today)}. Every phase but your period is estimated</Footnote>
    </Section>
  );
}

/** As many as are listed before one asks for all. */
const FEW = 5;
/** What was marked with the stools of the period, out of all of them. */
export function CameWith({ all, naming, today }: { all: Seen[]; naming: Naming; today: string }) {
  const [whole, setWhole] = useState(false);
  const marks = useMemo(() => marksOf(all), [all]);
  if (!marks.length) return null;
  return (
    <Section heading="What came with it">
      {(whole ? marks : marks.slice(0, FEW)).map(({ section, word, days }) => {
        const name = naming(section, word);
        const end = `${days.length} of ${stoolsIn(all.length)}`;
        return <Shares key={word} name={name} end={end} says={`${name}, ${end}`} slices={[{ tone: "t-marked", n: days.length }, { tone: "t-rest", n: all.length - days.length }]} note={days.length > 1 ? pastDays(days[0], days.at(-1)!, today) : pastDay(days[0], today)} />;
      })}
      {marks.length > FEW && <Word onClick={() => setWhole(!whole)}>{whole ? "Fewer" : `All ${marks.length}`}</Word>}
    </Section>
  );
}

/** How long they took. */
export function OnToilet({ all }: { all: Seen[] }) {
  const minutes = useMemo(() => minutesOf(all), [all]);
  if (!minutes) return null;
  const names = MINUTES.map((one, i) => (i === MINUTES.length - 1 ? `${one}+` : `${one}`));
  return (
    <Section heading="Minutes on the toilet">
      <Amounts>
        <Reading value={`${minutes.middle} min`} when={`usually, and longer than 10 in ${minutes.long} of ${minutes.all}`} />
        <Columns label={names.map((name, i) => `${name} minutes: ${minutes.numbers[i]}`).join(", ")} groups={minutes.numbers.map((n) => (n ? [{ n }] : null))} names={names} />
      </Amounts>
    </Section>
  );
}
