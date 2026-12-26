import { useMemo, useState } from "react";
import { AREAS } from "../areas";
import { Card, type Folding } from "../parts/Card";
import { Piles, Reading } from "../parts/Charts";
import { Icon } from "../parts/icons";
import { Legend } from "../parts/Legend";
import { Quiet } from "../parts/Message";
import { lengthOf } from "../parts/period";
import { typeText, type Naming, type Stool } from "../stool/stool";
import { clockOf, pastDay } from "../time";
import { LEAST_FOR_PERCENT, percentages, shareChange, shareOf } from "./statistics";
import { ByCycle, CameWith, ForDoctor, KindsBar, kindsOf, OnToilet, stoolsIn } from "./StoolSections";
import { KINDS, namesOf, partsOf, stoolsOfWeeks, stretchesOf, type Kind, type Seen } from "./stools";
import { beforeOf, datesOf, type Weeks } from "./weeks";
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
  const percents = percentages(kinds.map(({ n }) => n));
  const [one, two, usual, loose] = kinds.map(({ n }, i) => ({ n, percent: percents[i] }));
  const most = [{ name: "hard", n: one.n + two.n, percent: one.percent + two.percent }, { name: "usual", ...usual }, { name: "loose", ...loose }].reduce((a, b) => (b.n > a.n ? b : a));
  const of = `${most.n} of ${stoolsIn(all.length)}`;
  return all.length < LEAST_FOR_PERCENT ? [of, most.name] : [`${most.percent}% ${most.name}`, of];
}

/** What stools were beside the time before, each single one over time, and what goes with them: what a doctor would want to know, the cycle, symptoms and minutes.
 * A tap on a kind shows only that and its share, one on a stool what it was. */
export function StoolWeeks({ stools, period, naming, weeks, choice, folding, onOpen }: { stools: Stool[]; period: string[]; naming: Naming; weeks: Weeks; choice: Choice; folding: Folding; onOpen: (stool: Stool) => void }) {
  const [kind, setKind] = useState<Kind | null>(null);
  const [chosen, setChosen] = useState<string>();
  const start = weeks.count - lengthOf(choice.period, weeks.count);
  const { all, now, before, from, stretches, change } = useMemo(() => {
    const all = stoolsOfWeeks(stools, weeks);
    const now = all.filter(({ week }) => week >= start);
    const from = beforeOf(weeks, start);
    const before = from === null ? [] : all.filter(({ week }) => week >= from && week < start);
    return { all, now, before, from, stretches: stretchesOf(now, weeks, start), change: changeOf(now, before) };
  }, [stools, weeks, start]);
  const picked = now.find(({ stool, kind: own }) => stool.id === chosen && (!kind || own === kind));
  const read = (): [string, string] => {
    if (picked) return [typeText(picked.stool), `${pastDay(picked.stool.date, weeks.today)}, ${clockOf(picked.stool.logged_at)}`];
    if (!kind) return ["Every stool", "one block each, tap to see it"];
    const { n, name, text } = kindsOf(now).find(({ tone }) => tone === `t-${kind}`)!;
    const of = `${n} of ${stoolsIn(now.length)}`;
    return now.length < LEAST_FOR_PERCENT ? [of, name.toLowerCase()] : [`${text} ${name.toLowerCase()}`, of];
  };
  const [value, when] = read();
  const [most, mostOf] = now.length ? mostly(now) : [];
  return (
    <Card title={AREAS.stool.name} icon={AREAS.stool.icon} tone="stool" {...folding} note={change}>
      {now.length ? (
        <>
          <Reading value={most} when={mostOf} />
          <Legend
            label="Show only"
            kinds={COLOURS}
            chosen={(one) => one === kind}
            onPick={(one) => {
              setKind(one === kind ? null : one);
              setChosen(undefined);
            }}
          />
          <KindsBar name={datesOf(weeks, start, weeks.count - 1)} all={now} only={kind} />
          {before.length > 0 && <KindsBar name={datesOf(weeks, from!, start - 1)} all={before} only={kind} />}
          {picked ? (
            <button className="to-record" aria-label={`${value}, ${when}. Open`} onClick={() => onOpen(picked.stool)}>
              <Reading value={value} when={when}>
                <Icon name="next" size={16} />
              </Reading>
            </button>
          ) : (
            <Reading value={value} when={when} />
          )}
          <Piles
            label="Stool, every single one over time"
            piles={stretches.map(({ stools }) => stools.map(({ stool, kind: own, kinds }) => ({ id: stool.id, tones: kinds.map((one) => `t-${one}`), quiet: kind !== null && own !== kind })))}
            names={namesOf(stretches)}
            chosen={picked?.stool.id}
            says={`${value}, ${when}`}
            onChoose={(id) => setChosen(id === chosen ? undefined : id)}
          />
        </>
      ) : (
        <Quiet>No stools recorded in these weeks</Quiet>
      )}
      <ForDoctor stools={stools} weeks={weeks} />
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
