import { useMemo, useState, type ReactNode, type RefObject } from "react";
import { useData } from "@/data/DataProvider";
import { AREAS } from "../areas";
import { Fields, NameField } from "../parts/Fields";
import { FormSheet } from "../parts/FormSheet";
import { Icon } from "../parts/icons";
import { Note } from "../parts/Note";
import type { Chosen } from "../parts/onDay";
import { AddRow, Row, Tile, When } from "../parts/Row";
import { Section } from "../parts/Section";
import { Confirm, Sheet } from "../parts/Sheet";
import { useForm, useKeepUnsaved } from "../parts/unsaved";
import { useSheetChanges } from "../parts/useSaving";
import { useWord } from "../parts/useWord";
import { dayAndMonth, earlierDay } from "../time";
import { addOneOff, changeOneOff, oneOffsFrom, removeOneOff, wrongName, type OneOff } from "./oneOffs";
import { cardOf, ONCE, symptomsFrom } from "./symptoms";
import { SymptomIcon } from "./SymptomIcon";
import { useSymptoms } from "./useSymptoms";

interface Words {
  name?: string;
  note?: string;
  /** The day of a new one. */
  day?: string;
}

/** What happened now and then, for the card of Symptoms: that of the day, and a list of all of them. */
export function useOneOffs({ day, today, record }: Pick<Chosen, "day" | "today" | "record">): { card: ReactNode; sheets: ReactNode } {
  const { rows, read } = useData();
  const { symptoms, logs } = useSymptoms("symptoms").all;
  const notes = rows("symptom_diary");
  const all = useMemo(() => oneOffsFrom(symptoms, logs, notes), [symptoms, logs, notes]);
  const find = (id: string) => all.find((one) => one.id === id && !one.older);
  const { left, opened, setOpened, adding, field, toggle, leave } = useForm<Words, OneOff>("one-offs", find);
  const [listing, setListing] = useState(false);
  const { save, remove, deleting, setDeleting } = useSheetChanges(leave, opened !== null && !find(opened.id));
  const store = (name: string, note: string, on: string) =>
    save(async () => {
      const [items, categories, notes, [preferences]] = await Promise.all([read("symptom_items"), read("categories"), read("symptom_diary"), read("user_preferences")]);
      return opened ? changeOneOff({ notes }, opened, { name, note }) : addOneOff({ symptoms: symptomsFrom(items, preferences), categories, preferences, notes }, name, on, note, today);
    });
  const row = (one: OneOff, end?: ReactNode) => <Row key={one.id} picture={<Tile icon={<SymptomIcon name={one.name} />} />} name={one.name} note={one.note} end={end} onClick={one.older ? undefined : () => setOpened(one)} />;
  const years = [...new Set(all.map(({ date }) => date.slice(0, 4)))];
  return {
    card: (
      <Section heading={ONCE} keep="symptoms one-offs">
        {all.filter((one) => one.date === day && !one.older).map((one) => row(one, <Icon name="next" size={16} />))}
        <AddRow name="Add a one-off" onClick={() => record(toggle)} />
        {all.length > 0 && <Row picture={<Tile icon="calendar" />} name="All by date" end={<When>{all.length} <Icon name="next" size={16} /></When>} onClick={() => setListing(true)} />}
      </Section>
    ),
    sheets: (
      <>
        {listing && (
          <Sheet title={ONCE} icon={null} tone="symptoms" onClose={() => setListing(false)}>
            {years.map((year) => (
              <Section key={year} heading={year}>
                {all.filter(({ date }) => date.startsWith(year)).map((one) => row(one, <When>{dayAndMonth(one.date)}</When>))}
              </Section>
            ))}
          </Sheet>
        )}
        {(adding || opened) && <OneOffSheet key={opened?.id} one={opened ?? undefined} unsaved={left} field={field} day={opened?.date ?? left?.day ?? day} today={today} taken={(name, on) => wrongName(symptoms, all, name, on, (group) => AREAS[cardOf(rows("user_preferences")[0], group)].name, opened ?? undefined)} onDelete={opened ? () => setDeleting(true) : undefined} onSave={store} onClose={leave} />}
        {deleting && opened && <Confirm question={`Delete ${opened.name} of ${dayAndMonth(opened.date)}?`} action="Delete" onYes={() => void remove(async () => removeOneOff(await read("symptom_logs"), await read("symptom_diary"), opened))} onNo={() => setDeleting(false)} />}
      </>
    ),
  };
}

/** The sheet for one of them: what it was, on which day, and a note. Without `one` it is for a new one, which stays on the `day` the sheet was opened for. */
function OneOffSheet({ one, unsaved, field, day: given, today, taken, onDelete, onSave, onClose }: { one?: OneOff; unsaved?: Words; field?: RefObject<HTMLInputElement | null>; day: string; today: string; taken: (name: string, day: string) => string | null; onDelete?: () => void; onSave: (name: string, note: string, day: string) => Promise<boolean>; onClose: () => void }) {
  const [day] = useState(given);
  const name = useWord(undefined, one?.name, undefined, unsaved?.name);
  const start = one?.note ?? "";
  const [note, setNote] = useState(unsaved?.note ?? start);
  const changed = name.changed || note !== start;
  useKeepUnsaved<Words>("one-offs", one?.id, changed ? { ...(name.changed && { name: name.word }), ...(note !== start && { note }), ...(!one && { day }) } : null);
  return (
    <FormSheet title={one ? "Edit one-off" : "New one-off"} tone="symptoms" ready={name.fine} changed={() => changed} onDelete={onDelete} onSave={() => (name.isIn(taken(name.word, day)) ? undefined : onSave(name.word, note, day))} onClose={onClose}>
      <Section heading={earlierDay(day, today) || "Today"} keep={null}>
        <Fields>
          <NameField name={name} field={field} />
        </Fields>
      </Section>
      <Note note={note} onNote={setNote} />
    </FormSheet>
  );
}
