import { useMemo, useState } from "react";
import { FEW, ShowAll } from "../parts/Button";
import { Amounts, Columns, Footnote, named, Reading } from "../parts/Charts";
import { Section } from "../parts/Section";
import { Shares, type Slice } from "../parts/Shares";
import type { Naming } from "../stool/stool";
import { pastDay, pastDays } from "../time";
import { clearlyIn, cycleChange, LEAST_FOR_PERCENT, percentOf } from "./statistics";
import { spanOf } from "./weeks";
import { amountOf, cyclesOf, HOURS, hoursOf, KINDS, marksOf, MINUTES, minutesOf, PHASES, type Kind, type Seen, WAITS, waitsOf } from "./stools";
import { some } from "../../../supabase/functions/_shared/records";

export const stoolsIn = (n: number) => some(n, "stool");

/** "4", or "4.5" with half a stool. */
export const tenths = (n: number) => `${Math.round(n * 10) / 10}`;

/** How many of these are of each kind, from hard to loose. */
export function kindsOf(all: Seen[]): (Slice & { kind: string; name: string; text: string })[] {
  const numbers = KINDS.map(({ band }) => amountOf(all, band));
  return KINDS.map(({ band, name, types }, i) => ({ tone: `t-${band}`, kind: name.toLowerCase(), name: `${name} ${types}`, n: numbers[i], text: all.length < LEAST_FOR_PERCENT ? tenths(numbers[i]) : `${percentOf(numbers[i], all.length)}%` }));
}

/** Some stools split into their kinds. With `only` the others step back, and it says how many there are of that one. */
export function splitOf(name: string, all: Seen[], only: Kind | null) {
  const kinds = kindsOf(all);
  const some = kinds.find(({ tone }) => tone === `t-${only}`);
  const end = some ? `${tenths(some.n)} of ${stoolsIn(all.length)}` : stoolsIn(all.length);
  return { name, end, says: (some ? [some] : kinds).map(({ name, text }) => `${text} ${name.toLowerCase()}`).join(", "), slices: kinds.map((kind) => ({ ...kind, quiet: some && kind !== some })) };
}

/** The same as one bar. */
export const KindsBar = ({ name, when = false, all, only }: { name: string; when?: boolean; all: Seen[]; only: Kind | null }) => <Shares {...splitOf(name, all, only)} name={when ? <small>{name}</small> : name} tall />;

/** A phase with stools on fewer days than this says too little. */
const LEAST_DAYS = 7;
/** The kinds of stool in each phase, over all finished cycles there are: a few would say too little. */
export function ByCycle({ all, period, today, only }: { all: Seen[]; period: string[]; today: string; only: Kind | null }) {
  const { phases, differences, first, last } = useMemo(() => cyclesOf(all, period), [all, period]);
  const change = useMemo(() => cycleChange(differences), [differences]);
  if (change === null) return null;
  return (
    <Section heading="With your cycle" keep="trends cycle" end={<small>{spanOf(first, last, today)}</small>}>
      {change !== 0 && <Reading value={change < 0 ? "Harder before your period" : "Softer before your period"} when={`${clearlyIn(differences, change)} of ${differences.length} cycles`} />}
      {PHASES.map(({ phase, name }) => (new Set(phases[phase].map(({ stool }) => stool.date)).size < LEAST_DAYS ? <Shares key={phase} name={name} end="too few" says="Too few to say" slices={[]} /> : <KindsBar key={phase} name={name} all={phases[phase]} only={only} />))}
      <Footnote>Phases other than your period are estimated</Footnote>
    </Section>
  );
}

/** What was marked with the stools of the period, out of all of them. */
export function CameWith({ all, naming, today }: { all: Seen[]; naming: Naming; today: string }) {
  const [whole, setWhole] = useState(false);
  const marks = useMemo(() => marksOf(all), [all]);
  if (!marks.length) return null;
  return (
    <Section heading="What came with it" keep="trends came" end={<ShowAll count={marks.length} whole={whole} onTurn={setWhole} />}>
      {(whole ? marks : marks.slice(0, FEW)).map(({ section, word, days }) => {
        const name = naming(section, word);
        const end = `of ${stoolsIn(all.length)}`;
        return <Shares key={`${section} ${word}`} name={name} value={days.length} end={end} says={`${name}, ${days.length} ${end}`} slices={[{ tone: "t-marked", n: days.length }, { tone: "t-rest", n: all.length - days.length }]} note={days.length > 1 ? pastDays(days[0], days.at(-1)!, today) : pastDay(days[0], today)} />;
      })}
    </Section>
  );
}

/** How many days pass from one to the next, and at what time of the day they come. */
export function Rhythm({ all, start, today }: { all: Seen[]; start: number; today: string }) {
  const { waits, hours } = useMemo(() => ({ waits: waitsOf(all, start), hours: hoursOf(all.filter(({ week }) => week >= start)) }), [all, start]);
  const most = Math.max(...hours);
  const often = hours.indexOf(most);
  const total = stoolsIn(hours.reduce((sum, n) => sum + n, 0));
  const [low, high] = waits?.middle ?? [];
  return (
    <Section heading="Your rhythm" keep="trends rhythm">
      {waits && (
        <Amounts>
          <Reading value={high === 1 ? "Every day" : `Every ${low === high ? low : `${low}–${high}`} days`} when={waits.numbers.filter(Boolean).length > 1 ? "usually" : "always"} />
          <Columns label={WAITS.map((name, i) => `${name} ${name === "1" ? "day" : "days"}: ${waits.numbers[i]} times`).join(", ")} groups={waits.numbers.map((n) => (n ? [{ n }] : null))} names={named(WAITS)} />
          <p>
            <small>Days from one to the next</small>
            <small>
              longest {waits.longest.n}, {pastDays(waits.longest.from, waits.longest.to, today)}
            </small>
          </p>
        </Amounts>
      )}
      <Amounts>
        <Reading {...(hours.lastIndexOf(most) === often ? { value: `Between ${HOURS[often].replace("–", " and ")}`, when: `${most} of ${total}` } : { value: "At different times", when: total })} />
        <Columns label={HOURS.map((name, i) => `${name}: ${hours[i]}`).join(", ")} groups={hours.map((n) => (n ? [{ n }] : null))} names={named(HOURS)} />
        <p>
          <small>Time of the day</small>
        </p>
      </Amounts>
    </Section>
  );
}

/** How long they took. */
export function OnToilet({ all }: { all: Seen[] }) {
  const minutes = useMemo(() => minutesOf(all), [all]);
  if (!minutes) return null;
  const names = MINUTES.map((one, i) => (i === MINUTES.length - 1 ? `${one}+` : `${one}`));
  return (
    <Section heading="Minutes on the toilet" keep="trends minutes">
      <Amounts>
        <Reading value={`${minutes.middle} min`} when={`usually, and longer than 10 in ${minutes.long} of ${minutes.all}`} />
        <Columns label={names.map((name, i) => `${name} minutes: ${minutes.numbers[i]}`).join(", ")} groups={minutes.numbers.map((n) => (n ? [{ n }] : null))} names={named(names)} />
      </Amounts>
    </Section>
  );
}
