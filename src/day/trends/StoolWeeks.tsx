import { useMemo, useState } from "react";
import { AREAS } from "../areas";
import { Card, type Folding } from "../parts/Card";
import { Footnote, Reading } from "../parts/Charts";
import { Flow } from "../parts/Flow";
import { Legend } from "../parts/Legend";
import { Quiet } from "../parts/Message";
import { lengthOf } from "../parts/period";
import type { Naming, Stool } from "../stool/stool";
import { LEAST_FOR_PERCENT, percentOf, shareChange, shareOf } from "./statistics";
import { OverTime } from "./OverTime";
import { ByCycle, CameWith, KindsBar, kindsOf, OnToilet, Rhythm, splitOf, stoolsIn, tenths } from "./StoolSections";
import { KINDS, partsOf, stoolsOfWeeks, stretchesOf, type Kind, type Seen } from "./stools";
import { beforeOf, spanOfWeeks, type Weeks } from "./weeks";
import type { Choice } from "./WorkoutWeeks";

/** With the types each kind has, so that the colours need no explaining. */
const COLOURS = KINDS.map(({ band, name, types }) => ({ band, name: `${name} ${types}` }));

/** How the kinds of stool changed from the time before, in a few words. */
function changeOf(now: Seen[], before: Seen[]) {
  const change = shareChange(partsOf(now, "usual"), partsOf(before, "usual"));
  if (change === null) return undefined;
  if (change === 0) return "No clear difference";
  if (change > 0) return "More usual than before";
  const looser = shareOf(partsOf(now, "loose")) - shareOf(partsOf(before, "loose"));
  return looser > (shareOf(partsOf(before, "usual")) - shareOf(partsOf(now, "usual"))) / 2 ? "Looser than before" : "Harder than before";
}

/** What most of them were: hard, usual or loose, with how many. */
function mostly(all: Seen[]): [string, string] {
  const kinds = kindsOf(all);
  const [one, two, usual, loose] = kinds.map(({ n }) => n);
  const most = [{ name: "hard", n: one + two }, { name: "usual", n: usual }, { name: "loose", n: loose }].reduce((a, b) => (b.n > a.n ? b : a));
  const of = `${tenths(most.n)} of ${stoolsIn(all.length)}`;
  return all.length < LEAST_FOR_PERCENT ? [of, most.name] : [`${percentOf(most.n, all.length)}% ${most.name}`, of];
}

/** What stools were beside the time before, how they went over time, and what goes with them: the rhythm, the cycle, symptoms and minutes.
 * A tap on a kind shows only that and its share. */
export function StoolWeeks({ stools, period, naming, weeks, choice, folding, onOpen }: { stools: Stool[]; period: string[]; naming: Naming; weeks: Weeks; choice: Choice; folding: Folding; onOpen: (stool: Stool) => void }) {
  const [kind, setKind] = useState<Kind | null>(null);
  const start = weeks.count - lengthOf(choice.period, weeks.count);
  const { all, now, before, from, stretches, change } = useMemo(() => {
    const all = stoolsOfWeeks(stools, weeks);
    const now = all.filter(({ week }) => week >= start);
    const from = beforeOf(weeks, start);
    const before = from === null ? [] : all.filter(({ week }) => week >= from && week < start);
    return { all, now, before, from, stretches: stretchesOf(now, weeks, start), change: changeOf(now, before) };
  }, [stools, weeks, start]);
  const [most, mostOf] = now.length ? mostly(now) : [];
  return (
    <Card title={AREAS.stool.name} icon={AREAS.stool.icon} tone="stool" {...folding} note={change}>
      {now.length ? (
        <>
          <Reading value={most} when={mostOf} />
          <Legend label="Show only" kinds={COLOURS} chosen={(one) => one === kind} onPick={(one) => setKind(one === kind ? null : one)} />
          {before.length > 0 ? (
            <Flow above={splitOf(spanOfWeeks(weeks, start), now, kind)} below={splitOf(spanOfWeeks(weeks, from!, start - 1), before, kind)} />
          ) : (
            <>
              <KindsBar when name={spanOfWeeks(weeks, start)} all={now} only={kind} />
              {start > 0 && <Footnote>Too few earlier records to compare</Footnote>}
            </>
          )}
          <OverTime key={start} stretches={stretches} today={weeks.today} onOpen={onOpen} />
          <Rhythm all={all} start={start} today={weeks.today} />
        </>
      ) : (
        <Quiet>No stools recorded in these weeks</Quiet>
      )}
      <ByCycle all={all} period={period} today={weeks.today} only={kind} />
      {now.length > 0 && (
        <>
          <CameWith all={now} naming={naming} today={weeks.today} />
          <OnToilet all={now} />
        </>
      )}
    </Card>
  );
}
