import { useMemo, useState } from "react";
import { AREAS } from "../areas";
import { Card, type Folding } from "../parts/Card";
import { Graph, Reading } from "../parts/Charts";
import { Icon } from "../parts/icons";
import { Legend } from "../parts/Legend";
import { Quiet } from "../parts/Message";
import { lengthOf } from "../parts/period";
import { BANDS, TYPES, typeText, type Stool } from "../stool/stool";
import { clockOf, pastDay } from "../time";
import { dot as asDot, LEAST_WEEKS, trendOf } from "./statistics";
import { namesOf, whenOf, stoolsOfWeeks, stretchesOf, typeOfWeeks, type Weeks } from "./weeks";
import type { Choice } from "./WorkoutWeeks";

const USUAL = BANDS.find(({ band }) => band === "usual")!;
/** From the top of the scale down. */
const KINDS = [...BANDS].reverse();
/** Half a type is the least change worth telling. */
const LEAST = 0.5;

/** The type of stool over time: each one, the average of each day, week or month as a line, and the usual types behind them.
 * A tap on a kind shows only that and its share, one on a stool what it was, and sliding reads the line. */
export function StoolWeeks({ stools, weeks, choice, folding, onOpen }: { stools: Stool[]; weeks: Weeks; choice: Choice; folding: Folding; onOpen: (stool: Stool) => void }) {
  const [kind, setKind] = useState<string | null>(null);
  const [chosen, setChosen] = useState<{ at?: number; stool?: string }>({});
  const start = weeks.count - lengthOf(choice.period, weeks.count);
  const { marks, stretches, trend, enough } = useMemo(() => {
    const marks = stoolsOfWeeks(stools, weeks).filter(({ at }) => at > start - 0.5);
    const points = typeOfWeeks(marks);
    return { marks, stretches: stretchesOf(marks, weeks, start), trend: trendOf(points, LEAST), enough: points.length >= LEAST_WEEKS };
  }, [stools, weeks, start]);
  const note = trend ? `${trend.by > 0 ? "Softer" : "Harder"} ${whenOf(trend, weeks)}` : enough && "No clear change";
  const dots = stretches.flatMap(({ at, value, when }) => (value === null ? [] : [{ at, value, when }]));
  const place = dots.findIndex(({ at }) => at === chosen.at);
  const dot = dots.at(place);
  const shown = marks.map((mark) => ({ ...mark, quiet: kind !== null && mark.tone !== `t-${kind}` }));
  const stool = shown.some(({ id, quiet }) => id === chosen.stool && !quiet) ? stools.find(({ id }) => id === chosen.stool) : undefined;
  const some = shown.filter(({ quiet }) => !quiet).length;
  const read = (): [string, string] => {
    if (stool) return [typeText(stool), `${pastDay(stool.date, weeks.today)}, ${clockOf(stool.logged_at)}`];
    if (kind && place < 0) return [`${Math.round((100 * some) / marks.length)}% ${kind}`, `${some} of ${marks.length} stools`];
    return dot ? [`Type ${Number(dot.value.toFixed(1))}`, `on average, ${dot.when}`] : ["", ""];
  };
  const [value, when] = read();
  return (
    <Card title={AREAS.stool.name} icon={AREAS.stool.icon} tone="stool" {...folding} note={note}>
      {dot ? (
        <>
          {stool ? (
            <button className="to-record" aria-label={`${value}, ${when}. Open`} onClick={() => onOpen(stool)}>
              <Reading value={value} when={when}>
                <Icon name="next" size={16} />
              </Reading>
            </button>
          ) : (
            <Reading value={value} when={when} />
          )}
          <div className="beside-graph">
            <Legend
              label="Show only"
              kinds={KINDS}
              chosen={(one) => one === kind}
              onPick={(one) => {
                setKind(one === kind ? null : one);
                setChosen({});
              }}
            />
            <Graph
              label="Stool, the average type over time"
              dots={dots}
              from={start - 0.5}
              to={weeks.count - 0.5}
              names={namesOf(stretches)}
              line={trend ? [asDot(trend.from), asDot(trend.to)] : undefined}
              scale={{ gap: stretches.length < 2 ? 1 : Math.max(1, 1.5 * (stretches[1].at - stretches[0].at), 1.5 * (stretches.at(-1)!.at - stretches.at(-2)!.at)), quiet: kind !== null, numbers: TYPES, room: 0.5, good: [USUAL.types[0] - 0.5, USUAL.types.at(-1)! + 0.5], marks: shown, picked: stool?.id, onPick: (id) => setChosen({ stool: id }) }}
              chosen={dot}
              says={`${value}, ${when}`}
              onChoose={({ at }) => setChosen({ at })}
            />
          </div>
        </>
      ) : (
        <Quiet>No stools recorded in these weeks</Quiet>
      )}
    </Card>
  );
}
