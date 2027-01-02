import { useState, type ReactNode } from "react";
import { useData } from "@/data/DataProvider";
import type { Row } from "@/data/tables";
import { AREAS } from "../areas";
import { Card, type Folding } from "../parts/Card";
import { NotSaved } from "../parts/NotSaved";
import { Ago, datedText } from "../parts/Dated";
import type { Chosen } from "../parts/onDay";
import { AddRow } from "../parts/Row";
import { Things } from "../parts/Things";
import { useChanges } from "../parts/useSaving";
import { DayNote } from "./DayNote";
import { Felt } from "./Felt";
import { lastDay, strengthOf, tap, type Symptom } from "./symptoms";
import { SymptomIcon } from "./SymptomIcon";
import { useSymptoms } from "./useSymptoms";

/** What the person has or feels, in their groups, each recorded for the day with one tap and taken away with another. Its row says how long ago it was recorded last, and below all of them is a note about that day. How you feel begins with its `week` and its numbers, and `once` is what happened now and then. */
export function SymptomsCard({ day, today, record, week, tools, line, log, once, onEdit, onTrends, folding }: Pick<Chosen, "day" | "today" | "record" | "tools" | "line" | "log"> & { week?: ReactNode; once?: ReactNode; onEdit: () => void; onTrends?: () => void; folding: Folding }) {
  const { read } = useData();
  const { card, symptoms, groups, logs, byDay } = useSymptoms();
  const { failed, change } = useChanges();
  /** What was taken away here, so that a second tap brings back the same record. */
  const [taken] = useState<Row[]>(() => []);
  const recorded = byDay.get(day) ?? new Set<string>();
  const byId = (id: string) => symptoms.find((symptom) => symptom.id === id)!;
  const pick = (id: string) => {
    const go = () =>
      void change(async () => {
        const stored = await read("symptom_logs");
        const changes = tap(stored, id, day, taken);
        const those = stored.filter((log) => changes.some((one) => "remove" in one && one.remove.id === log.id));
        if (those.length) taken.splice(0, taken.length, ...taken.filter((log) => log.item_id !== id || log.date !== day), ...those);
        return changes;
      });
    if (recorded.has(id)) go();
    else record(go);
  };
  const [dates, setDates] = useState(false);
  const last = (id: string) => lastDay(byDay, id, day);
  /** An archived one still shows on a day it was recorded. */
  const offered = symptoms.filter((symptom) => symptom.on || recorded.has(symptom.id));
  const list = (heading: string, keep: string, some: Symptom[]): ReactNode => {
    const chosen = some.filter((symptom) => recorded.has(symptom.id)).map((symptom) => symptom.id);
    return (
      <Things
        key={keep}
        heading={heading}
        keep={`${card} ${keep}`}
        steady
        end={chosen.length > 0 && <small>{chosen.length}</small>}
        words={some.map((symptom) => symptom.id)}
        chosen={chosen}
        name={(id) => byId(id).name}
        says={(id) => {
          const date = last(id);
          return date && date !== day ? `${byId(id).name}, last ${datedText(date, day)}` : byId(id).name;
        }}
        ago={(id) => {
          const date = last(id);
          return date && <Ago date={date} day={day} today={today} dates={dates} onTurn={() => setDates(!dates)} />;
        }}
        icon={(id) => <SymptomIcon name={byId(id).name} />}
        last={(id) => {
          const strength = strengthOf(logs, id, day);
          return strength && `Strength ${strength}`;
        }}
        onPick={pick}
      />
    );
  };
  return (
    <Card title={AREAS[card].name} icon={AREAS[card].icon} tone={card} tools={tools} onEdit={onEdit} onTrends={onTrends} {...folding}>
      {week}
      {card === "symptoms" && line}
      {failed && <NotSaved />}
      {card === "feelings" && <Felt day={day} record={record} log={log} />}
      {card === "symptoms" && offered.length === 0 && <AddRow name="Add your symptoms" onClick={onEdit} />}
      {groups.map(({ id, name }) => {
        const some = offered.filter((symptom) => symptom.group === id);
        return some.length > 0 && list(name, id, some);
      })}
      {once}
      {(card === "feelings" || offered.length > 0) && <DayNote key={day} day={day} today={today} record={record} />}
    </Card>
  );
}
