"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DataProvider, useData, type Source } from "@/data/DataProvider";
import type { Entry } from "@/data/store";
import type { TableName } from "@/data/tables";
import { Calendar } from "./Calendar";
import { Icon, TypeIcon } from "./icons";
import { Problems } from "./Problems";
import { band, details, face, inOrder, typeText, type Stool } from "./stool";
import { StoolEdit } from "./StoolEdit";
import { StoolSheet, Types } from "./StoolSheet";
import { addDays, clockOf, dayOf, momentOf, write } from "./time";
import { openTrial } from "./trial";
import { Week } from "./Week";
import "./day.css";

const TABLES: readonly TableName[] = ["stool_logs", "stool_options", "period_logs", "user_preferences"];

export function DayScreen({ open = openTrial }: { open?: () => Promise<Source> }) {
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
          <Day />
          {source.example && <p className="example">Example with invented records</p>}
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

type Open = { sheet: "calendar" | "problems" | "edit stool" } | { sheet: "stool"; id: string; fresh: boolean };

function Day() {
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
      </header>
      <Week day={day} today={today} stools={byDay} onPick={pick} onOpen={edit} />
      <Unsent waiting={waiting.length - problems.length} unreachable={unreachable} problems={problems} onOpen={() => setOpen({ sheet: "problems" })} />
      <section className="card c-stool" aria-labelledby="stool">
        <h2 id="stool">
          <TypeIcon type={4} size={20} />
          Stool
        </h2>
        <button className="icon corner" aria-label="Edit stool" onClick={() => setOpen({ sheet: "edit stool" })}>
          <Icon name="edit" />
        </button>
        {failed && (
          <p className="failed" role="alert">
            Not saved. Tap the type again.
          </p>
        )}
        <Types label={(type) => `Add stool type ${type}`} onPick={(type) => void add(type)} />
      </section>
      {open?.sheet === "calendar" && <Calendar day={day} today={today} stools={byDay} period={new Set(rows("period_logs").map((row) => String(row.date)))} onPick={(date) => (pick(date), close())} onClose={close} />}
      {open?.sheet === "problems" && <Problems problems={problems} onClose={close} />}
      {open?.sheet === "edit stool" && <StoolEdit onClose={close} />}
      {open?.sheet === "stool" && <StoolSheet key={open.id} id={open.id} fresh={open.fresh} today={today} onClose={close} />}
    </>
  );
}

export function StoolLine({ stool }: { stool: Stool }) {
  return (
    <>
      <span className={`tile on t-${band(face(stool))}`}>
        <TypeIcon type={face(stool)} />
      </span>
      <span>
        {typeText(stool)}
        {details(stool) && <small>{details(stool)}</small>}
      </span>
      <span className="when">{clockOf(stool.logged_at)}</span>
    </>
  );
}

const changes = (n: number) => `${n} ${n === 1 ? "change" : "changes"}`;

function Unsent({ waiting, unreachable, problems, onOpen }: { waiting: number; unreachable: boolean; problems: Entry[]; onOpen: () => void }) {
  if (!problems.length && !(waiting && unreachable)) return null;
  return (
    <div className="unsent" role="status">
      {waiting > 0 && unreachable && <p>{changes(waiting)} saved on this phone, not sent yet</p>}
      {problems.length > 0 && (
        <button onClick={onOpen}>
          {changes(problems.length)} {problems.length === 1 ? "needs" : "need"} your answer
          <Icon name="next" size={16} />
        </button>
      )}
    </div>
  );
}
