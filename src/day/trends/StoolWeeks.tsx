import { useMemo, useState } from "react";
import { AREAS } from "../areas";
import { Card } from "../parts/Card";
import { Ring } from "../parts/Charts";
import { Legend } from "../parts/Legend";
import { Quiet } from "../parts/Message";
import { BANDS, type Stool } from "../stool/stool";
import { dayAndMonth, daysAndMonth } from "../time";
import { differenceOf } from "./statistics";
import { countStools, type Counts, type Weeks } from "./weeks";

const ALL = "every";
const KINDS = [{ band: ALL, name: "All" }, ...BANDS];
/** Longer than this, a day and a month could be of either year. */
const YEAR = 52;

const percent = (some: number, all: number) => (all ? `${Math.round((100 * some) / all)}%` : "–");
const stoolsOf = (n: number) => `${n} ${n === 1 ? "stool" : "stools"}`;

/** The share of each kind of stool in the last weeks, beside the weeks before them. */
export function StoolWeeks({ stools, weeks, period }: { stools: Stool[]; weeks: Weeks; period: number }) {
  const [kind, setKind] = useState("usual");
  const { was, now } = useMemo(() => countStools(stools, weeks, period), [stools, weeks, period]);
  // The largest change among the kinds on show.
  const told = BANDS.map(({ band, name }, i) => ({ band, name, by: differenceOf({ some: now.bands[i], all: now.all }, { some: was.bands[i], all: was.all }) }))
    .filter(({ band, by }) => by !== 0 && (kind === ALL || kind === band))
    .sort((a, b) => Math.abs(b.by) - Math.abs(a.by))[0];
  const dates = ({ from, to }: Counts) => (to - from >= YEAR ? `until ${dayAndMonth(weeks.sunday(to))}` : daysAndMonth(weeks.monday(from), weeks.sunday(to)));
  const ring = (counts: Counts) => {
    const shares = BANDS.map(({ band, name }, i) => ({ band, name, share: percent(counts.bands[i], counts.all) }));
    const shown = shares.filter(({ band }) => kind === ALL || kind === band);
    return (
      <figure>
        <Ring parts={BANDS.map(({ band }, i) => ({ tone: `t-${band}`, n: counts.bands[i], quiet: kind !== ALL && kind !== band }))} says={`${stoolsOf(counts.all)}: ${shown.map(({ name, share }) => `${share} ${name.toLowerCase()}`).join(", ")}`}>
          {kind === ALL
            ? shares.map(({ band, share }) => (
                <small key={band} className={`t-${band}`}>
                  {share}
                </small>
              ))
            : shown[0].share}
        </Ring>
        <figcaption>
          {dates(counts)}
          <small>{stoolsOf(counts.all)}</small>
        </figcaption>
      </figure>
    );
  };
  return (
    <Card title={AREAS.stool.name} icon={AREAS.stool.icon} tone="stool" note={told && `${told.name.toLowerCase()} ${told.by > 0 ? "↑" : "↓"} ${Math.round(Math.abs(told.by) * 100)} points`}>
      {was.all + now.all ? (
        <div className="compared">
          <Legend label="Type" side kinds={KINDS} chosen={(one) => one === kind} onPick={(one) => setKind(one === kind ? ALL : one)} />
          {was.to >= was.from && ring(was)}
          {ring(now)}
        </div>
      ) : (
        <Quiet>No stools recorded in these weeks</Quiet>
      )}
    </Card>
  );
}
