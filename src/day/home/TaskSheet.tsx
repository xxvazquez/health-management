"use client";

import { useState, type RefObject } from "react";
import { Boxes } from "../parts/Boxes";
import { Field, Fields, NameField } from "../parts/Fields";
import { FormSheet } from "../parts/FormSheet";
import { Icon } from "../parts/icons";
import { Note } from "../parts/Note";
import { IconChoice } from "../parts/IconChoice";
import { picturesOf } from "../parts/pictures";
import { OwnChoice } from "../parts/OwnChoice";
import { Switch, Toggle } from "../parts/Toggle";
import { useWord } from "../parts/useWord";
import { useKeepUnsaved } from "../parts/unsaved";
import { sortedBy } from "../parts/words";
import { dayOf, WEEKDAYS } from "../time";
import { Reminder } from "./Reminder";
import { Turns } from "./Turns";
import { useHome } from "./useHome";
import { ANY_TIME, canRemind, lastDone, MOST_TIMES, PARTS_OF_DAY, REPEATS, UNITS, type Done, type HomeTask, type ListName, type Repeat, type TaskWords } from "./home";

/** The first ones stand on the page itself. */
export const COMMON: Record<ListName, string[]> = {
  home: picturesOf(["utensils", "cooking-pot", "refrigerator", "shopping-cart", "trash-2", "washing-machine", "shirt", "bed-double", "sofa", "bath", "toilet", "spray-can", "brush-cleaning", "hugeicons:vacuum-cleaner", "mop", "broom", "lucide-lab:dishwasher", "hugeicons:oven", "hugeicons:sink-02", "towel-rack", "mirror-round", "tabler:window", "sprout", "coffee", "recycle", "lamp", "shower-head", "droplets", "wind", "flower-2", "paw-print", "dog", "cat", "car", "wrench", "mail", "wallet", "baby", "house"]),
  routines: picturesOf(["sunrise", "sun", "moon", "bed", "alarm-clock", "timer", "footprints", "dumbbell", "bike", "person-standing", "utensils", "salad", "apple", "soup", "egg-fried", "glass-water", "coffee", "shower-head", "toothbrush", "hugeicons:tongue", "hugeicons:dental-tooth", "tube-lotion", "droplets", "sparkles", "book-open", "pen-line", "music", "clapperboard", "brain", "heart-pulse", "smile", "leaf", "monitor-off", "shopping-cart"]),
  supplements: picturesOf(["pill", "pill-bottle", "tablets", "syringe", "droplet", "droplets", "milk", "glass-water", "test-tube", "flask-conical", "leaf", "sprout", "fish", "citrus", "apple", "carrot", "nut", "wheat", "bone", "heart-pulse", "brain", "hugeicons:dental-tooth", "shield-plus", "zap", "sparkles", "sunrise", "sun", "moon"]),
};
const OTHER = "other";
const NEW: TaskWords = { name: "", category: "", repeat: "daily", every: 1, perPeriod: 1, note: "", days: [], icon: null };

/** One task: what it is, how often it comes, and how it stands on paper. Without `task` it is a new one. `unsaved` is what was left of it when the app closed. */
export function TaskSheet({ task, unsaved, field, tasks, done, taken, onDelete, onSave, onClose }: { task?: HomeTask; unsaved?: Partial<TaskWords>; field?: RefObject<HTMLInputElement | null>; tasks: HomeTask[]; done: Done[]; taken: (words: TaskWords) => string | null; onDelete?: () => void; onSave: (words: TaskWords) => Promise<boolean>; onClose: () => void }) {
  const { list, paper, words: { short } } = useHome();
  const before: TaskWords = task ?? (list === "supplements" ? { ...NEW, category: ANY_TIME, appOnly: false } : NEW);
  const [words, setWords] = useState<TaskWords>({ ...before, ...unsaved });
  /** The emails are only of what two people share. */
  const reminds = (one: HomeTask) => list === "home" && canRemind(one);
  const name = useWord(undefined, task?.name, "Too long. Put the rest in the note.", unsaved?.name);
  const set = (changed: Partial<TaskWords>) => setWords((now) => ({ ...now, ...changed }));
  const used = (of: (task: HomeTask) => string | undefined) => sortedBy([...new Set(tasks.map((other) => of(other) ?? "").filter(Boolean))], (word) => word);
  const days = words.days?.length ? words.days : [0, 1, 2, 3, 4, 5, 6];
  const [today] = useState(() => dayOf(new Date()));
  const every = words.every ?? 1;
  const own = every > 1;
  /** A name that was taken may be free with another plan. */
  const plan = (changed: Partial<TaskWords>) => {
    name.type(name.word);
    set(changed);
  };
  const come = (repeat: Repeat, every: number, starts = today) => plan({ repeat, every, starts: every > 1 ? starts : task?.starts });
  const now = { ...NEW, ...words } as HomeTask;
  const save = () => {
    if (name.isIn(taken({ ...words, name: name.word }))) return undefined;
    return onSave({ ...words, name: name.word, remindFrom: reminds(now) ? words.remindFrom : "" });
  };
  const typed: TaskWords = { ...words, name: name.word };
  const differs = Object.fromEntries((Object.keys(typed) as (keyof TaskWords)[]).filter((key) => String(typed[key] ?? "") !== String(before[key] ?? "")).map((key) => [key, typed[key]]));
  const changed = Object.keys(differs).length > 0;
  useKeepUnsaved(list, task?.id, changed ? differs : null);
  return (
    <FormSheet title={`${task ? "Edit" : "New"} ${short}`} tone={list} ready={name.fine} changed={() => changed} onDelete={onDelete} onSave={save} onClose={onClose}>
      <Fields>
        <NameField name={name} field={field} />
        <Field label="How often">
          <select value={own ? OTHER : words.repeat} onChange={({ target }) => (target.value === OTHER ? come(words.repeat in UNITS ? words.repeat : "weekly", 2) : come(target.value as Repeat, 1))}>
            {Object.entries(REPEATS).map(([repeat, says]) => (
              <option key={repeat} value={repeat}>
                {says}
              </option>
            ))}
            <option value={OTHER}>Other…</option>
          </select>
          <Icon name="choose" size={16} />
        </Field>
        {own && <Turns repeat={words.repeat} every={every} starts={words.starts || today} today={today} onPick={come} />}
        <Field label="Times">
          <select value={words.perPeriod} onChange={(event) => set({ perPeriod: Number(event.target.value) })}>
            {Array.from({ length: MOST_TIMES }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {n === 1 ? "Once" : `${n} times`}
              </option>
            ))}
          </select>
          <Icon name="choose" size={16} />
        </Field>
        {reminds(now) && <Reminder task={now} last={task && lastDone(done, task, today)} today={today} onPick={set} />}
        {list === "supplements" ? (
          <Field label="Group">
            <select value={words.category} onChange={({ target }) => set({ category: target.value })}>
              {PARTS_OF_DAY.map((part) => (
                <option key={part}>{part}</option>
              ))}
            </select>
            <Icon name="choose" size={16} />
          </Field>
        ) : (
          <OwnChoice label="Group" value={words.category} words={used((other) => other.category)} none="None" onPick={(category) => set({ category })} />
        )}
        {list === "supplements" && paper && (
          <Field label="On paper">
            <Switch on={!words.appOnly} onTurn={(on) => set({ appOnly: !on })} />
          </Field>
        )}
      </Fields>
      {words.repeat === "daily" && !own && (
        <Boxes
          heading="Days"
          words={WEEKDAYS}
          chosen={days.map((day) => WEEKDAYS[day])}
          inside={(word) => word}
          onPick={(word) => {
            const day = WEEKDAYS.indexOf(word);
            const next = days.includes(day) ? days.filter((other) => other !== day) : [...days, day].sort();
            if (next.length) plan({ days: next.length === 7 ? [] : next });
          }}
        />
      )}
      {/* On paper two lines of it fit below the name. */}
      <Note
        note={words.note ?? ""}
        most={90}
        closed
        end={words.note?.trim() && <Toggle says="Print the note" on={!words.noteInApp} onTurn={(on) => set({ noteInApp: !on })}>Print</Toggle>}
        onNote={(note) => set({ note: note.replace(/\n/g, " ") })}
      />
      <IconChoice tone={list} common={COMMON[list]} chosen={words.icon ?? null} onPick={(icon) => set({ icon })} />
    </FormSheet>
  );
}
