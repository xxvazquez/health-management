"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DataProvider, useData, type Source } from "@/data/DataProvider";
import type { Entry } from "@/data/store";
import type { TableName } from "@/data/tables";
import { connected, openAccount, useAccount, useLink } from "./account";
import { Calendar } from "./Calendar";
import { DayBox } from "./parts/DayBox";
import { Icon } from "./parts/icons";
import { NotSaved } from "./parts/NotSaved";
import { TypeIcon } from "./stool/stoolIcons";
import { Problems } from "./Problems";
import { Initial, Settings } from "./Settings";
import { NewPassword, SignIn } from "./SignIn";
import { band, face, inOrder, typeText, type Stool } from "./stool/stool";
import { StoolEdit } from "./stool/StoolEdit";
import { StoolSheet, Types } from "./stool/StoolSheet";
import { addDays, clockOf, dayOf, momentOf, write } from "./time";
import { openTrial } from "./trial";
import { Week } from "./Week";
import { ExerciseIcon } from "./workout/ExerciseIcon";
import { useWorkout } from "./workout/useWorkout";
import { amount, type Exercise, type Lift } from "./workout/workout";
import { WorkoutCard } from "./workout/WorkoutCard";
import { WorkoutEdit } from "./workout/WorkoutEdit";
import { WorkoutSheet } from "./workout/WorkoutSheet";
import "./day.css";

const TABLES: readonly TableName[] = ["stool_logs", "stool_options", "period_logs", "user_preferences", "categories", "workout_items", "workout_logs"];

/** With a real project, the records of whoever is signed in. */
export function DayScreen({ open }: { open?: () => Promise<Source> }) {
  if (open || !connected) return <Opened open={open ?? openTrial} />;
  return <Signed />;
}

function Signed() {
  const account = useAccount();
  const [link, clearLink] = useLink();
  const id = account?.id;
  const open = useCallback(() => openAccount(id!), [id]);
  if (account === undefined) return <main className="day" />;
  if (account === null || link === "new password")
    return (
      <main className="day">{account ? <NewPassword onDone={clearLink} /> : <SignIn link={link} />}</main>
    );
  return <Opened key={account.id} open={open} email={account.email} />;
}

function Opened({ open, email }: { open: () => Promise<Source>; email?: string }) {
  const [source, setSource] = useState<Source | null>(null);
  const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    let left = false;
    open().then(
      (opened) => (left ? opened.store.close() : setSource(opened)),
      () => setBlocked(true),
    );
    return () => void (left = true);
  }, [open]);
  return (
    <main className="day">
      {blocked && <p className="failed">Lauva can’t store anything on this device, so nothing can be added.</p>}
      {source && (
        <DataProvider source={source} tables={TABLES}>
          <Day email={email} />
          {source.example && <p className="example">Demo · Sample data</p>}
        </DataProvider>
      )}
    </main>
  );
}

function useToday(): string {
  const [today, setToday] = useState(() => dayOf(new Date()));
  useEffect(() => {
    const check = () => setToday(dayOf(new Date()));
    const timer = window.setInterval(check, 30_000);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);
  return today;
}

type Open = { sheet: "calendar" | "problems" | "edit stool" | "edit workout" | "settings" } | { sheet: "workout"; exercise: Exercise; day: string; id?: string } | { sheet: "stool"; id: string; fresh: boolean };

function Day({ email }: { email?: string }) {
  const { rows, save, waiting, unreachable } = useData();
  const today = useToday();
  /** Null follows today, also past the turn of the day. */
  const [picked, setPicked] = useState<string | null>(null);
  const day = picked ?? today;
  const [open, setOpen] = useState<Open | null>(null);
  const [failed, setFailed] = useState(false);
  const close = useCallback(() => setOpen(null), []);

  const stools = rows("stool_logs") as Stool[];
  const byDay = useMemo(() => {
    const days = new Map<string, Stool[]>();
    for (const stool of inOrder(stools)) days.set(stool.date, [...(days.get(stool.date) ?? []), stool]);
    return days;
  }, [stools]);
  const pick = (date: string) => setPicked(date === today ? null : date);
  const edit = (stool: Stool) => setOpen({ sheet: "stool", id: stool.id, fresh: false });

  const { exercises, byDay: workouts } = useWorkout();
  const lift = (exercise: Exercise, date: string, saved?: Lift) => setOpen({ sheet: "workout", exercise, day: date, id: saved?.id });

  // A second tap before the sheet is open belongs to the first.
  const adding = useRef(false);
  const add = async (type: number) => {
    if (adding.current) return;
    adding.current = true;
    // Right after three the screen may still show the day before.
    const now = new Date().toISOString();
    const date = picked ?? dayOf(new Date(now));
    // An earlier day gets the same hour, to change if it was another.
    const stool: Stool = { id: crypto.randomUUID(), date, logged_at: date === dayOf(new Date(now)) ? now : momentOf(date, clockOf(now)), bristol_scores: [type], characteristics: [], hygiene: [], symptoms: [] };
    setFailed(false);
    try {
      await save([{ table: "stool_logs", row: stool }]);
      setOpen({ sheet: "stool", id: stool.id, fresh: true });
    } catch {
      setFailed(true);
    } finally {
      adding.current = false;
    }
  };

  const problems = waiting.filter((entry) => entry.problem);
  const title = day === today ? "Today" : day === addDays(today, -1) ? "Yesterday" : write(day, { weekday: "long" });
  return (
    <>
      <header className="top">
        <h1>
          <button onClick={() => setOpen({ sheet: "calendar" })} aria-label={`${title}, ${write(day, { day: "numeric", month: "long" })}. Choose a day`}>
            {title}
            <small>{write(day, { day: "numeric", month: "long" })}</small>
          </button>
        </h1>
        <button className="icon" aria-label="Calendar" onClick={() => setOpen({ sheet: "calendar" })}>
          <Icon name="calendar" />
        </button>
        <Initial email={email} onOpen={() => setOpen({ sheet: "settings" })} />
      </header>
      <Week day={day} today={today} onPick={pick}>
        {(date) => (
          <>
            {byDay.get(date)?.map((stool) => (
              <DayBox key={stool.id} tone={`t-${band(face(stool))}`} icon={<TypeIcon type={face(stool)} size={18} />} text={clockOf(stool.logged_at)} says={`${typeText(stool)} at ${clockOf(stool.logged_at)}`} onOpen={() => edit(stool)} />
            ))}
            {workouts.get(date)?.map((last) => {
              const exercise = exercises.find((other) => other.id === last.item_id)!;
              return <DayBox key={last.item_id} tone="c-workout" icon={<ExerciseIcon name={exercise.name} size={18} />} text={last.weight_kg} says={`${exercise.name}, ${amount(last, exercise)}`} onOpen={() => lift(exercise, date, last)} />;
            })}
          </>
        )}
      </Week>
      <Unsent waiting={waiting.length - problems.length} unreachable={unreachable} problems={problems} onOpen={() => setOpen({ sheet: "problems" })} />
      <section className="card c-stool" aria-labelledby="stool">
        <h2 id="stool">
          <TypeIcon type={4} size={20} />
          Stool
        </h2>
        <button className="icon corner" aria-label="Edit stool" onClick={() => setOpen({ sheet: "edit stool" })}>
          <Icon name="edit" />
        </button>
        {failed && <NotSaved hint="Tap the type again." />}
        <Types label={(type) => `Add stool type ${type}`} onPick={(type) => void add(type)} />
      </section>
      <WorkoutCard exercises={exercises} done={workouts.get(day) ?? []} onPick={(exercise, saved) => lift(exercise, day, saved)} onEdit={() => setOpen({ sheet: "edit workout" })} />
      {open?.sheet === "calendar" && <Calendar day={day} today={today} stools={byDay} period={new Set(rows("period_logs").map((row) => String(row.date)))} onPick={(date) => (pick(date), close())} onClose={close} />}
      {open?.sheet === "problems" && <Problems problems={problems} onClose={close} />}
      {open?.sheet === "settings" && <Settings email={email} unsent={waiting.length} onClose={close} />}
      {open?.sheet === "edit stool" && <StoolEdit onClose={close} />}
      {open?.sheet === "edit workout" && <WorkoutEdit today={today} onClose={close} />}
      {open?.sheet === "workout" && <WorkoutSheet key={`${open.exercise.id} ${open.day}`} exercise={open.exercise} day={open.day} today={today} id={open.id} onClose={close} />}
      {open?.sheet === "stool" && <StoolSheet key={open.id} id={open.id} fresh={open.fresh} today={today} onClose={close} />}
    </>
  );
}

const changes = (n: number) => `${n} ${n === 1 ? "change" : "changes"}`;

function Unsent({ waiting, unreachable, problems, onOpen }: { waiting: number; unreachable: boolean; problems: Entry[]; onOpen: () => void }) {
  if (!problems.length && !(waiting && unreachable)) return null;
  return (
    <div className="unsent" role="status">
      {waiting > 0 && unreachable && (
        <p className="notice">
          <span className="tile">
            <Icon name="waiting" />
          </span>
          <span>
            {changes(waiting)} not sent yet
            <small>Saved on this phone</small>
          </span>
        </p>
      )}
      {problems.length > 0 && (
        <button className="notice wrong" onClick={onOpen}>
          <span className="tile">
            <Icon name="clock" />
          </span>
          <span>
            {changes(problems.length)} {problems.length === 1 ? "needs" : "need"} your answer
          </span>
          <Icon name="next" size={16} />
        </button>
      )}
    </div>
  );
}
