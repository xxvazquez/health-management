"use client";

import { useState, type RefObject } from "react";
import { Field, Fields } from "../parts/Fields";
import { FormSheet } from "../parts/FormSheet";
import { Hint } from "../parts/Message";
import { Note } from "../parts/Note";
import { Section } from "../parts/Section";
import { TimeButton } from "../parts/TimeButton";
import { useKeepUnsaved } from "../parts/unsaved";
import { Wheels } from "../parts/Wheels";
import { clockOf, dayOf, earlierDay, momentOf } from "../time";
import { PasteRow } from "./PasteRow";
import { LEVELS, levelOf, wrongIn, type Measure, type Reading, type Typed } from "./pressure";

/** What was filled in. */
export interface ReadingWords extends Partial<Typed> {
  note?: string;
  clock?: string;
  /** The day of a new one. */
  day?: string;
}
export type Filled = Omit<Reading, "id">;

const FIELDS: { what: Measure; name: string; unit: string }[] = [
  { what: "systolic", name: "Systolic", unit: "mmHg" },
  { what: "diastolic", name: "Diastolic", unit: "mmHg" },
  { what: "pulse", name: "Pulse", unit: "a minute" },
];

/** The sheet for one reading. Without `reading` it is for a new one on `day`, or for those pasted from Apple Health, which Android doesn’t have. */
export function ReadingSheet({ reading, unsaved, field, day, today, onDelete, onSave, onClose }: { reading?: Reading; unsaved?: ReadingWords; field?: RefObject<HTMLInputElement | null>; day: string; today: string; onDelete?: () => void; onSave: (filled: Filled) => Promise<boolean>; onClose: () => void }) {
  const text = (value: unknown) => String(value ?? "");
  const [start] = useState(() => ({ systolic: text(reading?.systolic), diastolic: text(reading?.diastolic), pulse: text(reading?.pulse), note: text(reading?.note), clock: clockOf(reading?.measured_at ?? new Date().toISOString()) }));
  const [on] = useState(() => (reading ? dayOf(new Date(reading.measured_at)) : (unsaved?.day ?? day)));
  const [words, setWords] = useState({ ...start, ...unsaved });
  const [timing, setTiming] = useState(false);
  /** What is wrong shows once one tried to save. */
  const [tried, setTried] = useState(false);
  const differing = Object.fromEntries((Object.keys(start) as (keyof typeof start)[]).filter((key) => words[key] !== start[key]).map((key) => [key, words[key]]));
  const changed = Object.keys(differing).length > 0;
  useKeepUnsaved<ReadingWords>("pressure", reading?.id, changed ? { ...differing, ...(!reading && { day: on, clock: words.clock }) } : null);
  const fill = (patch: Partial<typeof start>) => setWords((now) => ({ ...now, ...patch }));
  const wrong = wrongIn(words);
  const save = () => {
    setTried(true);
    // The seconds of a reading stay as long as its time does.
    const measured_at = reading && words.clock === start.clock ? reading.measured_at : momentOf(on, words.clock);
    if (Object.keys(wrong).length || isAhead(measured_at)) return;
    return onSave({ measured_at, systolic: Number(words.systolic), diastolic: Number(words.diastolic), pulse: words.pulse ? Number(words.pulse) : null, note: words.note.trim() || null });
  };
  const earlier = earlierDay(on, today);
  return (
    <FormSheet title={reading ? "Edit reading" : "New reading"} tone="pressure" ready={words.systolic !== "" && words.diastolic !== ""} changed={() => changed} onDelete={onDelete} onSave={save} onClose={onClose}>
      {!reading && !/Android/.test(navigator.userAgent) && <PasteRow today={today} onSaved={() => !changed && onClose()} />}
      <Section heading={reading ? LEVELS[levelOf(reading)] : "Reading"} keep={null} end={<TimeButton day={earlier} clock={words.clock} open={timing} onTurn={() => setTiming(!timing)} />}>
        {timing && <Wheels clock={words.clock} onChange={(clock) => fill({ clock })} />}
        {tried && isAhead(momentOf(on, words.clock)) && <Hint>That time hasn’t come yet.</Hint>}
        <Fields>
          {FIELDS.map(({ what, name, unit }, i) => (
            <Field key={what} label={name} end={unit} wrong={tried ? wrong[what] : null}>
              <input ref={i === 0 ? field : undefined} inputMode="numeric" autoComplete="off" placeholder={what === "pulse" ? "Optional" : undefined} aria-invalid={tried && wrong[what] !== undefined} value={words[what]} onChange={({ target }) => fill({ [what]: target.value.replace(/\D/g, "").slice(0, 3) })} />
            </Field>
          ))}
        </Fields>
      </Section>
      <Note note={words.note} onNote={(note) => fill({ note })} />
    </FormSheet>
  );
}

const isAhead = (moment: string) => Date.parse(moment) > Date.now();
