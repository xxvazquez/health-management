import { useMemo, useState } from "react";
import { useData } from "@/data/DataProvider";
import { AREAS } from "../areas";
import type { Things } from "../Calendar";
import { Card, useFolding } from "../parts/Card";
import { DayBox } from "../parts/DayBox";
import type { Chosen, OnDay } from "../parts/onDay";
import { Icon } from "../parts/icons";
import { Confirm } from "../parts/Sheet";
import { useForm } from "../parts/unsaved";
import { useChanges, useCloseWhenGone } from "../parts/useSaving";
import { clockOf } from "../time";
import { numbers } from "../../../supabase/functions/_shared/pressure";
import { byDayFrom, deleted, LEVELS, levelOf, type Level, type Reading } from "./pressure";
import { ReadingSheet, type Filled, type ReadingWords } from "./ReadingSheet";

const KINDS = (Object.keys(LEVELS) as Level[]).map((id) => ({ id, name: LEVELS[id] }));

const saysOf = (reading: Reading) => `${numbers(reading)} at ${clockOf(reading.measured_at)}, ${levelOf(reading)}`;

/** One number over the other, as on the monitor: side by side they are wider than a day. */
const stacked = ({ systolic, diastolic }: Reading) => (
  <span>
    {systolic}
    <br />
    {diastolic}
  </span>
);

/** Blood pressure on Diary: a week with a box for each reading, in the colour of low, high or normal. The plus in its header adds one. */
export function usePressureDay({ today, dayNow, record, week, tools, line }: Pick<Chosen, "today" | "dayNow" | "record" | "week" | "tools" | "line">): OnDay & { things: Things } {
  const { rows, read } = useData();
  const readings = rows("blood_pressure") as Reading[];
  const byDay = useMemo(() => byDayFrom(readings), [readings]);
  const things = useMemo((): Things => ({ tone: "pressure", kinds: KINDS, byDay: new Map([...byDay].map(([date, those]) => [date, those.map((reading) => ({ id: levelOf(reading), text: stacked(reading), line: numbers(reading), says: saysOf(reading) }))])) }), [byDay]);
  const find = (id: string) => readings.find((reading) => reading.id === id);
  const { left, opened, setOpened, adding, field, toggle, leave } = useForm<ReadingWords, Reading>("pressure", find);
  useCloseWhenGone(opened !== null && !find(opened.id), leave);
  const [deleting, setDeleting] = useState(false);
  const { change } = useChanges();
  const folding = useFolding("pressure");
  const save = async (filled: Filled) => {
    const done = await change(async () => [opened ? { table: "blood_pressure", edit: { ...filled, id: opened.id } } : { table: "blood_pressure", row: { ...filled, id: crypto.randomUUID() } }]);
    if (done) leave();
    return done;
  };
  const remove = async () => {
    setDeleting(false);
    if (await change(async () => deleted((await read("user_preferences"))[0], opened!.id))) leave();
  };
  return {
    things,
    card: (
      <Card
        title={AREAS.pressure.name}
        icon={AREAS.pressure.icon}
        tone="pressure"
        tools={
          <>
            {tools}
            <button className="icon" aria-label="Add a reading" onClick={() => record(toggle)}>
              <Icon name="plus" />
            </button>
          </>
        }
        {...folding}
      >
        {week((date) => byDay.get(date)?.map((reading) => <DayBox key={reading.id} tone={`t-${levelOf(reading)}`} icon={null} text={stacked(reading)} says={saysOf(reading)} onOpen={() => setOpened(reading)} />))}
        {line}
      </Card>
    ),
    sheets: (
      <>
        {(adding || opened) && <ReadingSheet key={opened?.id} reading={opened ?? undefined} unsaved={left} field={field} day={dayNow()} today={today} onDelete={opened ? () => setDeleting(true) : undefined} onSave={save} onClose={leave} />}
        {deleting && <Confirm question="Delete this reading?" action="Delete" onYes={() => void remove()} onNo={() => setDeleting(false)} />}
      </>
    ),
  };
}
