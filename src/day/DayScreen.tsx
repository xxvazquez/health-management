"use client";

import { Activity, Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { DataProvider, useData, type Source } from "@/data/DataProvider";
import type { Entry } from "@/data/store";
import type { TableName } from "@/data/tables";
import { connected, initialOf, openAccount, useAccount, useLink, type Account } from "./account";
import { AREA_NAMES, AREAS, isShown, type Area } from "./areas";
import { Calendar } from "./Calendar";
import { daysShown } from "./daysShown";
import { useHomeDay, useOwnDay } from "./home/useHomeDay";
import { useJournalDay } from "./journal/useJournalDay";
import { useLock } from "./journal/useLock";
import { Arriving } from "./parts/Arriving";
import { Icon } from "./parts/icons";
import { keepPlace } from "./parts/keepPlace";
import { Hint, Quiet } from "./parts/Message";
import { MenuButton } from "./parts/Menu";
import { Month } from "./parts/Month";
import type { OnDay } from "./parts/onDay";
import { loadPicturesOf } from "./parts/pictures";
import { placeName, Places, type Place } from "./parts/Places";
import { keepLeft, leftBy, useLeft } from "./parts/useLeft";
import { Row, Tile } from "./parts/Row";
import { KeepSections, OnBand, useKept } from "./parts/Section";
import { Confirm } from "./parts/Sheet";
import { useBackCloses } from "./parts/back";
import { Top } from "./parts/Top";
import { unsavedIn } from "./parts/unsaved";
import { Problems } from "./Problems";
import { OpenSettings, Settings } from "./Settings";
import { NewPassword, SignIn } from "./SignIn";
import { MyInitial, useHome } from "./home/useHome";
import { useMealsDay } from "./meals/useMealsDay";
import { useMessages } from "./messages/useMessages";
import { calledTo } from "./messages/useNotifying";
import { usePressureDay } from "./pressure/usePressureDay";
import { useStoolDay } from "./stool/useStoolDay";
import { useFeelingsDay, useSymptomsDay } from "./symptoms/useSymptomsDay";
import { dayOf, earlierDay, namedDay } from "./time";
import { Trends, type Trended } from "./trends/Trends";
import { openTrial } from "./trial";
import { usePeriod } from "./period/usePeriod";
import { Week, type Boxes } from "./Week";
import { useWorkoutDay } from "./workout/useWorkoutDay";
import "./styles/index.css";
import { some } from "../../supabase/functions/_shared/records";

const TABLES: readonly TableName[] = ["stool_logs", "stool_options", "period_logs", "user_preferences", "categories", "symptom_items", "symptom_logs", "symptom_diary", "checkins", "journal_entries", "blood_pressure", "workout_items", "workout_logs", "food_items", "food_logs", "meals", "home_tasks", "home_task_entries", "home_sheet_pages", "home_settings", "partner_links", "habit_items", "habit_logs", "notes"];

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

/** The areas with dates of their own in their card. */
type Dated = Exclude<Area, "period">;
/** The day chosen on Home, and any chosen in the card of an area, on the day `on`. */
type Choice = { on: string; day: string } & Partial<Record<Dated, string>>;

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
  /** An earlier day stays chosen only until the day ends,
   * so that nothing is added to it by mistake the next morning. */
  const [choice, setChoice] = useLeft<Choice | null>("day", null);
  const choices: Choice = choice?.on === today ? choice : { on: today, day: today };
  const { day } = choices;
  const dayIn = (area?: Dated) => (area ? (choices[area] ?? today) : day);
  const [open, setOpen] = useState<Open | null>(null);
  const close = useCallback(() => setOpen(null), []);
  // The link in an email of home reminders ends in #shared, and a notification names its message. A home task, a group or a message that wasn't saved opens again on Home.
  const [led] = useState<Place | undefined>(() => (window.location.hash === "#shared" || calledTo() || unsavedIn(owner, "home") || unsavedIn(owner, "home groups") || unsavedIn(owner, "messages") ? "shared" : first === "day" ? undefined : first));
  const [place, setPlace] = useLeft<Place>("place", first, led);
  /** The places that were looked at. Each stays as it was left while another is shown. */
  const [seen, setSeen] = useState<Place[]>([place]);
  const preferences = rows("user_preferences")[0];
  const tasks = rows("home_tasks");
  useEffect(() => loadPicturesOf(tasks.filter((task) => !task.is_archived).map(({ icon, name }) => ({ icon: icon ? String(icon) : null, name: String(name) }))), [tasks]);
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

  /** Chooses a day in the card of an area, or at the top for the whole page. */
  const pick = (date: string, area?: Dated) => {
    setSure((now) => ({ ...now, [area ?? "page"]: undefined }));
    setChoice({ ...choices, [area ?? "day"]: date });
  };
  /** The earlier day on which one meant to record, in the card of an area or in the others. It is asked once, and again after another day was chosen. What isn't planned is asked each time. */
  const [sure, setSure] = useState<Partial<Record<Dated | "page", string>>>({});
  const [asked, setAsked] = useState<{ day: string; area?: Dated; then: () => void; unplanned?: string } | null>(null);
  const recordIn = (area?: Dated) => (then: () => void, unplanned?: string) => {
    const on = dayIn(area);
    if (!unplanned && (on === today || sure[area ?? "page"] === on)) then();
    else setAsked({ day: on, area, then, unplanned });
  };
  /** The calendar opened from the dates of a card chooses a day only for that one. */
  const [calendarOf, setCalendarOf] = useState<Area | undefined>();
  const chosenOf = calendarOf === "period" ? undefined : calendarOf;
  const openCalendar = (area?: Area) => {
    setCalendarOf(area);
    setOpen("calendar");
  };
  const period = usePeriod(today, () => openCalendar("period"));

  /** The dates to choose from, with what each day holds when it stands in the card of an `area`. */
  const week = (area?: Dated, boxes?: Boxes) => <Week key={days} days={days} day={dayIn(area)} today={today} onPick={(date) => pick(date, area)} period={period.days} onToday={() => (pick(today, area), openCalendar(area))} of={area && AREAS[area].name} boxes={boxes} />;
  /** Whether the dates of a card are shown, and what turns that. Journal and Blood pressure are nothing without them. */
  const folds = { stool: useKept("stool dates", true), feelings: useKept("feelings dates", true), workout: useKept("workout dates", true), meals: useKept("meals dates", true), supplements: useKept("supplements dates", true) };
  const { paper } = useHome("supplements");
  const chosenIn = (area: Dated) => {
    const on = dayIn(area);
    const { name } = AREAS[area];
    const [open = true, turn] = area in folds && !(area === "supplements" && paper) ? folds[area as keyof typeof folds] : [];
    const earlier = earlierDay(on, today);
    const back = earlier && (
      <OnBand>
        <button className="word" aria-label={`${name}: back to today`} onClick={() => pick(today, area)}>
          Back to today
        </button>
      </OnBand>
    );
    return {
      day: on,
      today,
      dayNow: () => (on === today ? dayOf(new Date()) : on),
      record: recordIn(area),
      week: (boxes: Boxes) => open && week(area, boxes),
      onDay: (date: string) => pick(date, area),
      tools: (
        <>
          {turn && (
            <button className="icon" aria-label={`${name} week`} aria-expanded={open} onClick={turn}>
              <Icon name="week" />
            </button>
          )}
          <button className="icon calendar" aria-label={`${name} calendar`} onClick={() => openCalendar(area)}>
            <Icon name="calendar" />
          </button>
        </>
      ),
      /** For a card without a line of its own that says the day. */
      line: earlier && (
        <h3 className="on-day">
          {earlier}
          {back}
        </h3>
      ),
      log: { heading: earlier ? `Log · ${earlier}` : "Log", end: back, steady: true },
    };
  };
  const record = recordIn();
  const stool = useStoolDay({ ...chosenIn("stool"), onTrends: () => go("trends", "stool") });
  const symptoms = useSymptomsDay({ ...chosenIn("symptoms"), onTrends: () => go("trends", "symptoms") });
  const feelings = useFeelingsDay({ ...chosenIn("feelings"), onTrends: () => go("trends", "feelings") });
  const lock = useLock(account);
  const journal = useJournalDay({ ...chosenIn("journal"), lock, onTrends: () => lock.open(() => go("trends", "journal")) });
  const pressure = usePressureDay(chosenIn("pressure"));
  const workout = useWorkoutDay({ ...chosenIn("workout"), onTrends: () => go("trends", "workout") });
  const meals = useMealsDay({ ...chosenIn("meals"), onTrends: () => go("trends", "meals") });
  const supplements = useOwnDay("supplements", { ...chosenIn("supplements"), onTrends: () => go("trends", "supplements") });
  const routines = useOwnDay("routines", { ...chosenIn("routines"), week: undefined, onTrends: () => go("trends", "routines") });
  const home = useHomeDay({ day, today, record, onTrends: () => go("trends", "home") });
  const messages = useMessages(today, !account, () => {
    setOpen(null);
    go("shared");
  });
  const areas: Record<Area, OnDay> = { stool, symptoms, feelings, journal, pressure, workout, meals, supplements, routines, period };
  const cardsOf = (one: Place) => (one === "shared" ? [{ name: "messages", ...messages }, { name: "home", ...home }] : shownAreas.map((name) => ({ name, ...areas[name] })));

  const problems = waiting.filter((entry) => entry.problem);
  /** One of them shows what stands in the journal. */
  const written = problems.some(({ table }) => table === "journal_entries");
  const shownDay = day === today ? "Today" : namedDay(day);
  const settings = <OpenSettings account={account} onOpen={() => setOpen("settings")} />;
  const trends = (only?: Trended) => (
    <Trends today={today} only={only} lock={lock} onStool={stool.onOpen}>
      {settings}
    </Trends>
  );
  /** Diary or Home on the chosen day. */
  const dayOn = (one: Place) => {
    const cards = cardsOf(one);
    return (
      <>
        <Top title={placeName(one)}>
          {one === "day" ? null : home.paper ? (
            <>
              <button className="icon" aria-label={`Calendar, ${shownDay}`} onClick={() => openCalendar()}>
                <Icon name="calendar" />
              </button>
              <Month {...home.paper} last={today.slice(0, 7)} />
            </>
          ) : (
            <MenuButton label={`Calendar, ${shownDay}`} shown={shownDay} disabled={!arrived} onClick={() => openCalendar()} />
          )}
          {settings}
        </Top>
        {arrived ? (
          <>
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
      <Unsent waiting={waiting.length - problems.length} unreachable={unreachable} problems={problems} onOpen={() => (written ? lock.open(() => setOpen("problems")) : setOpen("problems"))} />
      {seen.map((one) => (
        <Activity key={one} mode={one === view ? "visible" : "hidden"}>
          {one === "trends" ? trends() : dayOn(one)}
        </Activity>
      ))}
      {from && trends(from.card)}
      <Places now={place} fresh={{ shared: messages.fresh }} onGo={go} />
      {open === "calendar" && <Calendar tone={calendarOf ?? "home"} day={calendarOf === "period" ? today : dayIn(chosenOf)} start={place === "shared" ? home.paper?.month : undefined} today={today} stools={calendarOf === "stool" ? stool.byDay : undefined} things={calendarOf && calendarOf !== "stool" ? { symptoms, feelings, journal, pressure, workout, meals, supplements, routines, period }[calendarOf].things : undefined} period={place === "day" ? period.days : NONE} home={place === "shared" ? home.month : undefined} onPick={(date) => (pick(date, chosenOf), (calendarOf === "routines" ? routines : calendarOf === "supplements" ? supplements : place === "shared" ? home : undefined)?.paper?.onPick(date.slice(0, 7)), close())} onClose={close} />}
      {open === "problems" && !(written && lock.locked) && <Problems problems={problems} onClose={close} />}
      {open === "settings" && <Settings account={account} lock={lock} unsent={waiting.length} unanswered={problems.length} onClose={close} />}
      {asked?.day === dayIn(asked?.area) && (
        <Confirm
          question={asked.unplanned ? `Record “${asked.unplanned}”?` : `Record for ${namedDay(asked.day)}?`}
          note={asked.unplanned ? `It isn’t planned for ${asked.day === today ? "today" : namedDay(asked.day)}.` : `That isn’t today, ${namedDay(today)}.`}
          action="Record"
          undoable
          onYes={() => {
            setSure((now) => ({ ...now, [asked.area ?? "page"]: asked.day }));
            setAsked(null);
            asked.then();
          }}
          onNo={() => setAsked(null)}
        />
      )}
      {stool.sheets}
      {symptoms.sheets}
      {feelings.sheets}
      {journal.sheets}
      {pressure.sheets}
      {workout.sheets}
      {meals.sheets}
      {supplements.sheets}
      {routines.sheets}
      {home.sheets}
      {messages.sheets}
      {lock.sheet}
    </>
  );
}

const changes = (n: number) => some(n, "change");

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
