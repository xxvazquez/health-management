"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { DataProvider, useData, type Source } from "@/data/DataProvider";
import type { Entry } from "@/data/store";
import type { TableName } from "@/data/tables";
import { connected, openAccount, useAccount, useLink, type Account } from "./account";
import { AREA_NAMES, AREAS, isShown, type Area } from "./areas";
import { Calendar } from "./Calendar";
import { Animals } from "./home/Animals";
import { HomeCard } from "./home/HomeCard";
import { HomeEdit } from "./home/HomeEdit";
import type { Marks } from "./home/HomePaper";
import { HomePrint } from "./home/HomePrint";
import { useHome } from "./home/useHome";
import { Arriving } from "./parts/Arriving";
import { Card } from "./parts/Card";
import { DayBox } from "./parts/DayBox";
import { Icon } from "./parts/icons";
import { Hint, Quiet } from "./parts/Message";
import { NotSaved } from "./parts/NotSaved";
import { Places, type Place } from "./parts/Places";
import { useBackCloses } from "./parts/Sheet";
import { Top } from "./parts/Top";
import { TypeIcon } from "./stool/stoolIcons";
import { Problems } from "./Problems";
import { Initial, Settings } from "./Settings";
import { NewPassword, SignIn } from "./SignIn";
import { band, face, inOrder, typeText, type Stool } from "./stool/stool";
import { StoolEdit } from "./stool/StoolEdit";
import { StoolSheet, Types } from "./stool/StoolSheet";
import { addDays, clockOf, dayAndMonth, dayOf, momentOf, write } from "./time";
import { Trends } from "./trends/Trends";
import { openTrial } from "./trial";
import { Week } from "./Week";
import { ExerciseIcon } from "./workout/ExerciseIcon";
import { useWorkout } from "./workout/useWorkout";
import { amount, type Exercise, type Lift } from "./workout/workout";
import { WorkoutCard } from "./workout/WorkoutCard";
import { WorkoutEdit } from "./workout/WorkoutEdit";
import { WorkoutSheet } from "./workout/WorkoutSheet";
import "./styles/index.css";

const TABLES: readonly TableName[] = ["stool_logs", "stool_options", "period_logs", "user_preferences", "categories", "workout_items", "workout_logs", "home_tasks", "home_task_entries", "home_settings", "partner_links"];

/** With a real project, the records of whoever is signed in. `first` is the place that the address opens. */
export function DayScreen({ open, first = "day" }: { open?: () => Promise<Source>; first?: Place }) {
  if (open || !connected) return <Opened open={open ?? openTrial} first={first} />;
  return <Signed first={first} />;
}

function Signed({ first }: { first: Place }) {
  const account = useAccount();
  const [link, clearLink] = useLink();
  const id = account?.id;
  const open = useCallback(() => openAccount(id!), [id]);
  if (account === undefined) return <main className="day" />;
  if (account === null || link === "new password")
    return (
      <main className="day">{account ? <NewPassword onDone={clearLink} /> : <SignIn link={link} />}</main>
    );
  return <Opened key={account.id} open={open} account={account} first={first} />;
}

function Opened({ open, account, first }: { open: () => Promise<Source>; account?: Account; first: Place }) {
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
      {blocked && <Hint>Lauva can’t save anything on this phone.</Hint>}
      {source && (
        <DataProvider source={source} tables={TABLES}>
          <Day account={account} first={first} />
          {source.example && <Quiet>Demo · Sample data</Quiet>}
        </DataProvider>
      )}
    </main>
  );
}

const NONE = new Set<string>();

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

type Open = { sheet: "calendar" | "problems" | "edit stool" | "edit workout" | "settings" | "edit home" | "print" } | { sheet: "workout"; exercise: Exercise; day: string; id?: string } | { sheet: "stool"; id: string; fresh: boolean };

function Day({ account, first }: { account?: Account; first: Place }) {
  const { rows, save, waiting, arrived, unreachable } = useData();
  const today = useToday();
  /** Null follows today. An earlier day stays chosen only until the day ends,
   * so that nothing is added to it by mistake the next morning. */
  const [choice, setChoice] = useState<{ day: string; on: string } | null>(null);
  const picked = choice?.on === today ? choice.day : null;
  const day = picked ?? today;
  const [open, setOpen] = useState<Open | null>(null);
  const [failed, setFailed] = useState(false);
  const close = useCallback(() => setOpen(null), []);
  // The link in an email of home reminders ends in #shared.
  const [place, setPlace] = useState<Place>(() => (window.location.hash === "#shared" ? "shared" : first));
  /** Marked from paper and not saved yet. Kept here, so a look at Day doesn't lose them. */
  const [marks, setMarks] = useState<Marks>({});
  const { counts, names, looks } = useHome();
  const preferences = rows("user_preferences")[0];
  const [stoolShown, workoutShown] = [isShown(preferences, "stool"), isShown(preferences, "workout")];
  /** How far down Day was when a card there opened its trends. The way back leads there again. */
  const [left, setLeft] = useState<number | null>(null);
  /** What the next place shows first: a card, or how far down it is. */
  const landing = useRef<Area | number>(0);
  const go = (next: Place, to: Area | number = next === "day" ? (left ?? 0) : 0) => {
    landing.current = to;
    // Otherwise the browser moves the page once more after Back.
    if (typeof to === "string") window.history.scrollRestoration = "manual";
    setLeft(typeof to === "string" ? window.scrollY : null);
    setPlace(next);
    // Loading again then stays where one went.
    const { hash, pathname } = window.location;
    if (hash || pathname.includes("/trends")) window.history.replaceState(window.history.state, "", pathname.replace(/trends\/?$/, ""));
    if (next === place) window.scrollTo(0, 0);
  };
  const shown = useRef(place);
  useLayoutEffect(() => {
    if (shown.current === place) return;
    shown.current = place;
    const to = landing.current;
    window.scrollTo(0, typeof to === "number" ? to : 0);
    const card = typeof to === "string" && document.getElementById(to)?.closest(".card");
    // The first card is there already, with the title above it.
    if (card && card !== document.querySelector(".card")) card.scrollIntoView();
  }, [place]);
  useBackCloses(left !== null, () => {
    // Back closes a sheet over the trends first.
    if (document.querySelector("dialog[open]:not(.leaving)")) return false;
    go("day");
    return true;
  });

  const stools = rows("stool_logs") as Stool[];
  const period = useMemo(() => new Set(rows("period_logs").map((row) => String(row.date))), [rows]);
  const byDay = useMemo(() => {
    const days = new Map<string, Stool[]>();
    for (const stool of inOrder(stools)) days.set(stool.date, [...(days.get(stool.date) ?? []), stool]);
    return days;
  }, [stools]);
  const pick = (date: string) => setChoice(date === today ? null : { day: date, on: today });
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
  const settings = <Initial email={account?.email} onOpen={() => setOpen({ sheet: "settings" })} />;
  return (
    <>
      <Unsent waiting={waiting.length - problems.length} unreachable={unreachable} problems={problems} onOpen={() => setOpen({ sheet: "problems" })} />
      {place === "trends" ? (
        <Trends today={today}>{settings}</Trends>
      ) : (
        <>
          <Top
            title={
              <button disabled={!arrived} onClick={() => setOpen({ sheet: "calendar" })} aria-label={`${title}, ${dayAndMonth(day)}. Choose a day`}>
                {title}
                <small>{dayAndMonth(day)}</small>
              </button>
            }
          >
            {day !== today && (
              <button className="icon" aria-label="Back to today" onClick={() => pick(today)}>
                <Icon name="latest" />
              </button>
            )}
            <button className="icon" aria-label="Calendar" disabled={!arrived} onClick={() => setOpen({ sheet: "calendar" })}>
              <Icon name="calendar" />
            </button>
            {settings}
          </Top>
          {arrived ? (
            <>
              <Week day={day} today={today} period={place === "day" ? period : NONE} onPick={pick}>
                {(date) =>
                  place === "shared" ? (
                    (["me", "partner"] as const).map((who) => {
                      const n = counts.get(date)?.[who];
                      const other = counts.get(date)?.[who === "me" ? "partner" : "me"] ?? 0;
                      return n ? <DayBox key={who} tone={`c-${looks[who]}${n > other ? " more" : n < other ? " less" : " same"}`} icon={<Animals who={looks[who]} size={18} />} text={n} says={`${names[who]}, ${n} done, ${dayAndMonth(date)}`} onOpen={() => pick(date)} /> : null;
                    })
                  ) : (
                    <>
                      {stoolShown && byDay.get(date)?.map((stool) => (
                        <DayBox key={stool.id} tone={`t-${band(face(stool))}`} icon={<TypeIcon type={face(stool)} size={18} />} text={clockOf(stool.logged_at)} says={`${typeText(stool)} at ${clockOf(stool.logged_at)}`} onOpen={() => edit(stool)} />
                      ))}
                      {workoutShown && workouts.get(date)?.map((last) => {
                        const exercise = exercises.find((other) => other.id === last.item_id)!;
                        return <DayBox key={last.item_id} tone="c-workout" icon={<ExerciseIcon name={exercise.name} size={18} />} text={last.weight_kg} says={`${exercise.name}, ${amount(last, exercise)}`} onOpen={() => lift(exercise, date, last)} />;
                      })}
                    </>
                  )
                }
              </Week>
              {place === "shared" ? (
                <HomeCard day={day} onEdit={() => setOpen({ sheet: "edit home" })} onPrint={() => setOpen({ sheet: "print" })} today={today} marks={marks} onMark={setMarks} covered={open !== null} />
              ) : (
                <>
                  {stoolShown && (
                    <Card title={AREAS.stool.name} icon={AREAS.stool.icon} tone="stool" onEdit={() => setOpen({ sheet: "edit stool" })} onTrends={() => go("trends", "stool")}>
                      {failed && <NotSaved hint="Tap the type again." />}
                      <Types label={(type) => `Add stool type ${type}`} onPick={(type) => void add(type)} />
                    </Card>
                  )}
                  {workoutShown && <WorkoutCard exercises={exercises} done={workouts.get(day) ?? []} onPick={(exercise, saved) => lift(exercise, day, saved)} onEdit={() => setOpen({ sheet: "edit workout" })} onTrends={() => go("trends", "workout")} />}
                  {!AREA_NAMES.some((area) => isShown(preferences, area)) && <Quiet>Everything on Day is hidden. Settings brings it back.</Quiet>}
                </>
              )}
            </>
          ) : (
            <Arriving />
          )}
        </>
      )}
      <Places now={place} onGo={go} />
      {open?.sheet === "calendar" && <Calendar day={day} today={today} stools={place === "day" && stoolShown ? byDay : undefined} period={place === "day" ? period : NONE} onPick={(date) => (pick(date), close())} onClose={close} />}
      {open?.sheet === "problems" && <Problems problems={problems} onClose={close} />}
      {open?.sheet === "settings" && <Settings account={account} unsent={waiting.length} unanswered={problems.length} onClose={close} />}
      {open?.sheet === "edit stool" && <StoolEdit onClose={close} />}
      {open?.sheet === "edit home" && <HomeEdit onClose={close} />}
      {open?.sheet === "print" && <HomePrint today={today} onClose={close} />}
      {open?.sheet === "edit workout" && <WorkoutEdit today={today} onClose={close} />}
      {open?.sheet === "workout" && <WorkoutSheet key={`${open.exercise.id} ${open.day}`} exercise={open.exercise} day={open.day} today={today} id={open.id} onClose={close} />}
      {open?.sheet === "stool" && <StoolSheet key={open.id} id={open.id} fresh={open.fresh} today={today} onClose={close} />}
    </>
  );
}

const changes = (n: number) => `${n} ${n === 1 ? "change" : "changes"}`;

/** Along the top edge of the screen. What needs an answer comes first. */
function Unsent({ waiting, unreachable, problems, onOpen }: { waiting: number; unreachable: boolean; problems: Entry[]; onOpen: () => void }) {
  if (problems.length)
    return (
      <button className="notice wrong" onClick={onOpen}>
        {changes(problems.length)} {problems.length === 1 ? "needs" : "need"} your answer
        <Icon name="next" size={16} />
      </button>
    );
  if (!waiting || !unreachable) return null;
  return (
    <p className="notice" role="status">
      <Icon name="waiting" />
      <span>
        No connection: {changes(waiting)} {waiting === 1 ? "is" : "are"} only on this phone
        <small>Lauva sends {waiting === 1 ? "it" : "them"} once you’re connected</small>
      </span>
    </p>
  );
}
