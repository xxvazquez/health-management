"use client";

import { Activity, Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { DataProvider, useData, type Source } from "@/data/DataProvider";
import type { Entry } from "@/data/store";
import type { TableName } from "@/data/tables";
import { connected, initialOf, openAccount, useAccount, useLink, type Account } from "./account";
import { AREA_NAMES, AREAS, isShown, type Area } from "./areas";
import { Calendar } from "./Calendar";
import { daysShown } from "./daysShown";
import { useHomeDay, useRoutinesDay } from "./home/useHomeDay";
import { Arriving } from "./parts/Arriving";
import { Icon } from "./parts/icons";
import { keepPlace } from "./parts/keepPlace";
import { Hint, Quiet } from "./parts/Message";
import { MenuButton } from "./parts/Menu";
import { Month } from "./parts/Month";
import type { OnDay } from "./parts/onDay";
import { placeName, Places, type Place } from "./parts/Places";
import { keepLeft, leftBy, useLeft } from "./parts/useLeft";
import { Row, Tile } from "./parts/Row";
import { KeepSections, Section } from "./parts/Section";
import { Confirm } from "./parts/Sheet";
import { useBackCloses } from "./parts/back";
import { Top } from "./parts/Top";
import { unsavedIn } from "./parts/unsaved";
import { Problems } from "./Problems";
import { OpenSettings, Settings } from "./Settings";
import { NewPassword, SignIn } from "./SignIn";
import { MyInitial } from "./home/useHome";
import { useStoolDay } from "./stool/useStoolDay";
import { dayOf, namedDay } from "./time";
import { Trends, type Trended } from "./trends/Trends";
import { openTrial } from "./trial";
import { Week } from "./Week";
import { useWorkoutDay } from "./workout/useWorkoutDay";
import "./styles/index.css";

const TABLES: readonly TableName[] = ["stool_logs", "stool_options", "period_logs", "user_preferences", "categories", "workout_items", "workout_logs", "home_tasks", "home_task_entries", "home_settings", "partner_links", "habit_items", "habit_logs"];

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
    <main className="day" onClickCapture={keepPlace}>
      {blocked && <Hint>Lauva can’t save anything on this phone.</Hint>}
      {source && (
        <DataProvider source={source} tables={TABLES}>
          <KeepSections>
            <MyInitial value={initialOf(account)}>
              <Day account={account} first={first} />
            </MyInitial>
          </KeepSections>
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

type Open = "calendar" | "problems" | "settings";

function Day({ account, first }: { account?: Account; first: Place }) {
  const { owner, rows, waiting, arrived, unreachable } = useData();
  const today = useToday();
  /** Null follows today. An earlier day stays chosen only until the day ends,
   * so that nothing is added to it by mistake the next morning. */
  const [choice, setChoice] = useLeft<{ day: string; on: string } | null>("day", null);
  const picked = choice?.on === today ? choice.day : null;
  const day = picked ?? today;
  const [open, setOpen] = useState<Open | null>(null);
  const close = useCallback(() => setOpen(null), []);
  // The link in an email of home reminders ends in #shared. A home task that wasn't saved opens again on Home.
  const [led] = useState<Place | undefined>(() => (window.location.hash === "#shared" || unsavedIn(owner, "home") ? "shared" : first === "day" ? undefined : first));
  const [place, setPlace] = useLeft<Place>("place", first, led);
  /** The places that were looked at. Each stays as it was left while another is shown. */
  const [seen, setSeen] = useState<Place[]>([place]);
  const preferences = rows("user_preferences")[0];
  const days = daysShown(preferences);
  const shownAreas = AREA_NAMES.filter((area) => isShown(preferences, area));
  /** The card that opened its trends, and on which place. The way back leads there again. */
  const [from, setFrom] = useLeft<{ card: Trended; place: Place } | null>("card", null, led && null);
  const view = from ? "card" : place;
  /** How far down each view was left. */
  const spots = useRef<Partial<Record<typeof view, number>>>({});
  const go = (next: Place, card?: Trended) => {
    spots.current[view] = window.scrollY;
    if (card) spots.current.card = 0;
    setFrom(card ? { card, place } : null);
    setPlace(next);
    if (!card) setSeen((now) => (now.includes(next) ? now : [...now, next]));
    // Loading again then stays where one went.
    const { hash, pathname } = window.location;
    if (hash || pathname.includes("/trends")) window.history.replaceState(window.history.state, "", pathname.replace(/trends\/?$/, ""));
    if (next === place && !from) window.scrollTo(0, 0);
  };
  const shown = useRef<typeof view | null>(null);
  useLayoutEffect(() => {
    if (!shown.current) spots.current = { ...(leftBy(owner).spots as typeof spots.current | undefined) };
    if (shown.current === view) return;
    shown.current = view;
    window.scrollTo(0, spots.current[view] ?? 0);
  }, [owner, view]);
  useEffect(() => {
    // Otherwise the browser moves the page once more after Back or a reload.
    window.history.scrollRestoration = "manual";
    const leaving = () => {
      if (document.visibilityState === "hidden") keepLeft(owner, "spots", { ...spots.current, [view]: window.scrollY });
    };
    document.addEventListener("visibilitychange", leaving);
    return () => document.removeEventListener("visibilitychange", leaving);
  }, [owner, view]);
  useBackCloses(from !== null, () => go(from!.place));

  const period = useMemo(() => new Set(rows("period_logs").map((row) => String(row.date))), [rows]);
  const pick = (date: string) => {
    setSure(null);
    setChoice(date === today ? null : { day: date, on: today });
  };
  /** The earlier day on which one meant to record. It is asked once, and again after another day was chosen. What isn't planned is asked each time. */
  const [sure, setSure] = useState<string | null>(null);
  const [asked, setAsked] = useState<{ day: string; then: () => void; unplanned?: string } | null>(null);
  const record = (then: () => void, unplanned?: string) => (!unplanned && (day === today || sure === day) ? then() : setAsked({ day, then, unplanned }));

  const strip = { days, day, today, onPick: pick };
  /** What each day of the week holds, inside the card of its area. */
  const week = (area: Area, boxes: (date: string) => ReactNode) => (
    <Section heading="History" keep={`week ${area}`}>
      <Week key={days} {...strip} of={AREAS[area].name} boxes={boxes} />
    </Section>
  );
  const chosen = { day, today, dayNow: () => picked ?? dayOf(new Date()), record, week };
  const stool = useStoolDay({ ...chosen, onTrends: () => go("trends", "stool") });
  const workout = useWorkoutDay({ ...chosen, onTrends: () => go("trends", "workout") });
  const routines = useRoutinesDay({ day, today, record, onTrends: () => go("trends", "routines") });
  const home = useHomeDay({ day, today, record, onTrends: () => go("trends", "home") });
  const areas: Record<Area, OnDay> = { stool, workout, routines };
  const cardsOf = (one: Place) => (one === "shared" ? [{ name: "home", ...home }] : shownAreas.map((name) => ({ name, ...areas[name] })));

  const problems = waiting.filter((entry) => entry.problem);
  const shownDay = day === today ? "Today" : namedDay(day);
  const settings = <OpenSettings account={account} onOpen={() => setOpen("settings")} />;
  const trends = (only?: Trended) => (
    <Trends today={today} only={only} onStool={stool.onOpen}>
      {settings}
    </Trends>
  );
  /** Diary or Home on the chosen day. */
  const dayOn = (one: Place) => {
    const cards = cardsOf(one);
    return (
      <>
        <Top title={placeName(one)}>
          {one === "day" && day !== today && (
            <button className="icon" aria-label="Back to today" onClick={() => pick(today)}>
              <Icon name="latest" />
            </button>
          )}
          {one === "shared" && home.paper ? (
            <>
              <button className="icon" aria-label={`Calendar, ${shownDay}`} onClick={() => setOpen("calendar")}>
                <Icon name="calendar" />
              </button>
              <Month {...home.paper} last={today.slice(0, 7)} />
            </>
          ) : (
            <MenuButton label={`Calendar, ${shownDay}`} shown={shownDay} disabled={!arrived} onClick={() => setOpen("calendar")} />
          )}
          {settings}
        </Top>
        {arrived ? (
          <>
            {one === "day" && (
              <div className="weekly">
                <Week key={days} {...strip} period={period} onToday={() => (pick(today), setOpen("calendar"))} />
              </div>
            )}
            {cards.map(({ name, card }) => (
              <Fragment key={name}>{card}</Fragment>
            ))}
            {cards.length === 0 && <Quiet>Everything here is hidden. Settings brings it back.</Quiet>}
          </>
        ) : (
          <Arriving />
        )}
      </>
    );
  };
  return (
    <>
      <Unsent waiting={waiting.length - problems.length} unreachable={unreachable} problems={problems} onOpen={() => setOpen("problems")} />
      {seen.map((one) => (
        <Activity key={one} mode={one === view ? "visible" : "hidden"}>
          {one === "trends" ? trends() : dayOn(one)}
        </Activity>
      ))}
      {from && trends(from.card)}
      <Places now={place} onGo={go} />
      {open === "calendar" && <Calendar day={day} start={place === "shared" ? home.paper?.month : undefined} today={today} stools={place === "day" && shownAreas.includes("stool") ? stool.byDay : undefined} period={place === "day" ? period : NONE} recording={place === "day"} home={place === "shared" ? home.month : undefined} onPick={(date) => (pick(date), place === "shared" && home.paper?.onPick(date.slice(0, 7)), close())} onClose={close} />}
      {open === "problems" && <Problems problems={problems} onClose={close} />}
      {open === "settings" && <Settings account={account} unsent={waiting.length} unanswered={problems.length} onClose={close} />}
      {asked?.day === day && (
        <Confirm
          question={asked.unplanned ? `Record “${asked.unplanned}”?` : `Record for ${namedDay(day)}?`}
          note={asked.unplanned ? `It isn’t planned for ${day === today ? "today" : namedDay(day)}.` : `That isn’t today, ${namedDay(today)}.`}
          action="Record"
          undoable
          onYes={() => {
            setSure(day);
            setAsked(null);
            asked.then();
          }}
          onNo={() => setAsked(null)}
        />
      )}
      {stool.sheets}
      {workout.sheets}
      {routines.sheets}
      {home.sheets}
    </>
  );
}

const changes = (n: number) => `${n} ${n === 1 ? "change" : "changes"}`;

/** The first card of the page. What needs an answer comes first. */
function Unsent({ waiting, unreachable, problems, onOpen }: { waiting: number; unreachable: boolean; problems: Entry[]; onOpen: () => void }) {
  if (problems.length)
    return (
      <div className="notice">
        <Row picture={<Tile icon="attention" />} name={`${changes(problems.length)} ${problems.length === 1 ? "needs" : "need"} your answer`} end={<Icon name="next" />} onClick={onOpen} />
      </div>
    );
  if (!unreachable) return null;
  const [what, then] = waiting ? [`${changes(waiting)} ${waiting === 1 ? "is" : "are"} only on this phone`, `Lauva sends ${waiting === 1 ? "it" : "them"} once you’re connected`] : ["this may not be the latest", "Lauva catches up once you’re connected"];
  return (
    <div className="notice" role="status">
      <Row picture={<Tile icon="waiting" />} name={`No connection: ${what}`} note={then} />
    </div>
  );
}
