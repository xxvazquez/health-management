import { useMemo } from "react";
import { useData } from "@/data/DataProvider";
import { some } from "../../../supabase/functions/_shared/records";
import { AREAS } from "../areas";
import type { Entry } from "../journal/journal";
import { Card, type Folding } from "../parts/Card";
import { Amounts, Columns, Footnote, Reading } from "../parts/Charts";
import { Facts } from "../parts/Facts";
import { Quiet } from "../parts/Message";
import { lengthOf } from "../parts/period";
import { Section } from "../parts/Section";
import { Shares } from "../parts/Shares";
import { columnsOf } from "./routines";
import { namesBelow, type Weeks } from "./weeks";
import type { Choice } from "./WorkoutWeeks";
import { LEAST_WRITTEN, writtenByDay, writtenIn } from "./written";

const MOODS = ["Low", "In the middle", "High"];

/** How much was written in the journal, on a day of each mood too, and the words used most. A day without an entry is left out, and a mood stands beside what was written, never as its reason. */
export function JournalWeeks({ weeks, choice, folding }: { weeks: Weeks; choice: Choice; folding: Folding }) {
  const { rows } = useData();
  const [entries, checkins] = [rows("journal_entries") as unknown as Entry[], rows("checkins")];
  const days = useMemo(() => writtenByDay(entries), [entries]);
  const mood = useMemo(() => new Map(checkins.flatMap(({ date, mood }) => (typeof mood === "number" ? [[String(date), mood] as const] : []))), [checkins]);
  const start = weeks.count - lengthOf(choice.period, weeks.count);
  const { all, before, points, moods, most } = useMemo(() => writtenIn(days, mood, weeks, start), [days, mood, weeks, start]);
  const { bars, each, from } = columnsOf(points, weeks, start);
  const longest = Math.max(1, ...moods.map(({ words }) => words));
  const enough = moods.map((one) => one.days >= LEAST_WRITTEN);
  return (
    <Card title={AREAS.journal.name} icon={AREAS.journal.icon} tone="journal" {...folding}>
      {!all.days && <Quiet>Nothing written in these weeks</Quiet>}
      {all.days > 0 && (
        <Section heading="How much you write" keep="trends journal">
          <Amounts>
            <Reading value={`${some(all.words, "word")} a day`} when={before ? `${before.words} before` : undefined} />
            <Columns label={`Words a day in ${each > 1 ? "every four weeks" : "each week"}: ${bars.map((n) => (n === null ? "nothing written" : Math.round(n))).join(", ")}`} groups={bars.map((n) => (n === null ? null : [{ n: Math.round(n) }]))} names={namesBelow(weeks, start, { each, from })} />
          </Amounts>
          <Footnote>On the {some(all.days, "day")} you wrote</Footnote>
        </Section>
      )}
      {enough.some(Boolean) && (
        <Section heading="Beside your mood" keep="trends journal mood">
          {moods.map(({ words, days }, i) =>
            enough[i] ? (
              <Shares key={MOODS[i]} name={MOODS[i]} value={some(words, "word")} end={some(days, "day")} says={`${MOODS[i]}: ${some(words, "word")} a day, ${some(days, "day")}`} slices={[{ tone: "t-marked", n: words }, { tone: "t-rest", n: longest - words }]} />
            ) : (
              <Shares key={MOODS[i]} name={MOODS[i]} end="too few" says="Too few to say" slices={[]} />
            ),
          )}
          <Footnote>Words a day, on days with both</Footnote>
        </Section>
      )}
      {most.length > 0 && (
        <Section heading="Words you use most" keep="trends journal words">
          <Facts facts={most.map(({ word, times }) => ({ name: word, value: some(times, "time") }))} />
        </Section>
      )}
    </Card>
  );
}
