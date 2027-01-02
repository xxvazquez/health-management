import { addDays, addMonths, dayAndMonth, daysBetween, monthName, shortMonth, WEEKDAYS, weekday, weekStart, writeSpan } from "../time";
import type { HomeTask, Repeat } from "./home";

// The printed sheets: A4 landscape, 9 mm circles for 8 mm stickers.
// Sizes are in points (the page is 842 × 595). Circles and the space around
// them never shrink: a page that gets too full goes on to another one.

export type SheetKind = "daily" | "weekly" | "monthly" | "seasonal";
const SHEET_KINDS: SheetKind[] = ["daily", "weekly", "monthly", "seasonal"];
/** What each is called in the app. The last is the sheet of a year, for all that comes less than monthly. */
export const KINDS: Record<SheetKind, string> = { daily: "Daily", weekly: "Weekly", monthly: "Monthly", seasonal: "Yearly" };
const KIND_OF: Record<Repeat, SheetKind> = {
  daily: "daily",
  weekdays: "daily",
  weekly: "weekly",
  monthly: "monthly",
  quarterly: "seasonal",
  "twice-yearly": "seasonal",
};

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
const DAY_LETTERS = "MTWTFSS";

export interface SheetSection {
  band: string;
  rows: HomeTask[];
}
export interface SheetPage {
  /** `kind/name`. */
  key: string;
  name: string;
  kind: SheetKind;
  sections: SheetSection[];
  /** The picture chosen for it, which stands beside its name on paper. */
  icon: string | null;
  /** How many empty rows it ends with, to write something in. */
  empty: number;
}
/** What a person can choose about a page. */
export type PageChoice = Pick<SheetPage, "icon" | "empty">;
export const MOST_EMPTY = 4;

export const CIRCLE = (9 * 72) / 25.4;
const ROOM = 584.25 - 53.25 - 10;
export const HEADING = 23;
/** An empty row: a circle with a line below it to write on. */
export const EMPTY = 51;
const PAD = 4.5;
export const PAIR = 5;
const WEEKS = 15;

/** First day of the month n months away. */
const monthAfter = (iso: string, n: number) => `${addMonths(iso.slice(0, 7), n)}-01`;
const monthStart = (iso: string) => `${iso.slice(0, 7)}-01`;

// ---- pages ----

const taskDays = (task: HomeTask) => (task.days && task.days.length ? task.days : ALL_DAYS);

/** What a task stands under on paper. */
export const groupName = (task: HomeTask) => task.category.trim() || "Other";

/** The printed pages, daily first. One page for the days, one for the weeks and so on,
 * with the groups as bands on it, in the order the tasks come in. Archived tasks are left off. `chosen` is what was chosen about a page. */
export function sheetPages(tasks: HomeTask[], chosen: (page: Pick<SheetPage, "key" | "kind" | "name">) => Partial<PageChoice> = () => ({})): SheetPage[] {
  const pages = new Map<string, SheetPage>();
  for (const task of tasks) {
    if (task.archived) continue;
    const kind = KIND_OF[task.repeat];
    const name = `${KINDS[kind]} ${task.shared ? "home tasks" : task.supplement ? "supplements" : "routines"}`;
    const key = `${kind}/${name}`;
    let page = pages.get(key);
    if (!page) pages.set(key, (page = { icon: null, empty: 0, ...chosen({ key, name, kind }), key, name, kind, sections: [] }));
    const band = groupName(task);
    let section = page.sections.find((s) => s.band === band);
    if (!section) page.sections.push((section = { band, rows: [] }));
    section.rows.push(task.noteInApp ? { ...task, note: "" } : task);
  }
  return [...pages.values()].sort((a, b) => SHEET_KINDS.indexOf(a.kind) - SHEET_KINDS.indexOf(b.kind));
}

const noteOf = (task: HomeTask) => task.note?.trim() ?? "";
/** On how many lines the name and the note of a task stand. */
export const linesOf = (task: HomeTask) => ({ name: Math.max(1, Math.ceil(task.name.length / 37)), note: Math.ceil(noteOf(task).length / 45) });

function textHeight(task: HomeTask): number {
  const { name, note } = linesOf(task);
  return 11.2 * name + (note ? 2 + 8.85 * note : 0) + 5;
}

export const circlesOf = (task: HomeTask) => Math.max(1, task.perPeriod);

export const rowHeight = (task: HomeTask) => Math.max(circlesOf(task) * CIRCLE + (circlesOf(task) - 1) * PAIR + 2 * PAD, textHeight(task));

/** Spreads a page's sections over as many paper pages as needed. A section
 * moves whole to the next page; only one taller than a full page goes on
 * over pages. */
export function splitPage(page: SheetPage): SheetSection[][] {
  const parts: SheetSection[][] = [];
  let current: SheetSection[] = [];
  let left = ROOM;
  for (const { band, rows } of page.sections) {
    if (!rows.length) continue;
    const head = band ? HEADING : 0;
    const whole = head + rows.reduce((sum, t) => sum + rowHeight(t), 0);
    if (current.length && whole > left) {
      parts.push(current);
      current = [];
      left = ROOM;
    }
    let group: HomeTask[] = [];
    left -= head;
    for (const row of rows) {
      if (group.length && rowHeight(row) > left) {
        current.push({ band, rows: group });
        parts.push(current);
        current = [];
        group = [];
        left = ROOM - head;
      }
      group.push(row);
      left -= rowHeight(row);
    }
    current.push({ band, rows: group });
  }
  if (!current.length) return parts;
  const empty = page.empty * EMPTY;
  if (empty > left) {
    // The empty rows never stand alone. The last section goes along whole, or its last two tasks when it has no room for that.
    const last = current[current.length - 1];
    const head = last.band ? HEADING : 0;
    const heightOf = (rows: HomeTask[]) => head + rows.reduce((sum, t) => sum + rowHeight(t), 0) + empty;
    const along = current.length > 1 && heightOf(last.rows) <= ROOM ? last.rows.length : ([2, 1].find((n) => last.rows.length > n && heightOf(last.rows.slice(-n)) <= ROOM) ?? 0);
    const stay = last.rows.slice(0, last.rows.length - along);
    parts.push([...current.slice(0, -1), ...(stay.length ? [{ band: last.band, rows: stay }] : [])]);
    current = [{ band: last.band, rows: last.rows.slice(stay.length) }];
  }
  parts.push(current);
  return parts;
}

// ---- columns ----

export interface SheetColumn {
  small: string;
  bold: string;
  /** A divider before it: Mondays, a new month or year. */
  line: boolean;
  date: string;
  day: boolean;
}

export function dayColumns(days: string[]): SheetColumn[] {
  return days.map((date, i) => ({ small: DAY_LETTERS[weekday(date)], bold: String(Number(date.slice(8))), line: i > 0 && weekday(date) === 0, date, day: true }));
}

export function weekColumns(first: string): SheetColumn[] {
  const days = Array.from({ length: WEEKS }, (_, i) => addDays(first, 7 * i));
  return days.map((date, i) => ({ small: shortMonth(date.slice(0, 7)), bold: String(Number(date.slice(8))), line: i > 0 && date.slice(5, 7) !== days[i - 1].slice(5, 7), date, day: false }));
}

export function monthColumns(first: string, step: number, count: number): SheetColumn[] {
  const days = Array.from({ length: count }, (_, i) => monthAfter(first, step * i));
  return days.map((date, i) => ({ small: date.slice(0, 4), bold: shortMonth(date.slice(0, 7)), line: i > 0 && date.slice(0, 4) !== days[i - 1].slice(0, 4), date, day: false }));
}

/** Whether a task that comes every so many days, weeks or months is on in the one around `date`. */
export function isOn({ repeat, every = 1, starts }: HomeTask, date: string): boolean {
  if (every < 2 || !starts) return true;
  const months = (iso: string) => 12 * Number(iso.slice(0, 4)) + Number(iso.slice(5, 7));
  const passed = repeat === "monthly" ? months(date) - months(starts) : repeat === "weekly" ? daysBetween(weekStart(starts), weekStart(date)) / 7 : daysBetween(starts, date);
  return passed % every === 0;
}

/** Is the task due in this column? Otherwise its circle is crossed out. `isHoliday` knows only the holidays its group has off. */
export function hasCircle(task: HomeTask, column: SheetColumn, index: number, isHoliday: (iso: string) => boolean): boolean {
  if (!isOn(task, column.date)) return false;
  if (column.day && isHoliday(column.date)) return false;
  if (column.day && !taskDays(task).includes(weekday(column.date))) return false;
  if (task.repeat === "weekdays") return weekday(column.date) < 5;
  if (task.repeat === "twice-yearly") return index % 2 === 0;
  return true;
}

// ---- blocks: weekly sheets hold 15 weeks, yearly ones 12 months, from the start date ----

function weekBlock(iso: string, started: string): string {
  const first = weekStart(started);
  return addDays(first, 7 * WEEKS * Math.max(0, Math.floor(daysBetween(first, iso) / (7 * WEEKS))));
}

export function yearBlock(iso: string, started: string): string {
  const months = 12 * (Number(iso.slice(0, 4)) - Number(started.slice(0, 4))) + Number(iso.slice(5, 7)) - Number(started.slice(5, 7));
  return monthAfter(monthStart(started), 12 * Math.max(0, Math.floor(months / 12)));
}

/** The weekly blocks the printed days of a month fall in: usually one, two
 * when a block ends that month. */
export function weekBlocks(month: string, started: string, fromHalf: boolean): string[] {
  const first = monthStart(month);
  const last = addDays(monthAfter(first, 1), -1);
  const from = fromHalf ? addDays(first, 16) : first;
  return [...new Set([weekBlock(from, started), weekBlock(last, started)])];
}

// ---- one paper page ----

export interface PaperPage {
  page: SheetPage;
  part: SheetSection[];
  /** How many empty rows it ends with: those of its page, on the last paper of it. */
  empty: number;
  title: string;
  columns: SheetColumn[];
  /** Grid columns: 16 for both halves of a daily page, so they line up. */
  count: number;
  when: string;
  span: string;
}

/** A page split over several paper pages is named after its own bands there, while there is room for their names. */
function titleOf(page: SheetPage, part: SheetSection[], parts: number): string {
  const bands = part.map((s) => s.band).filter(Boolean);
  if (parts > 1 && [1, 2].includes(bands.length)) return `${page.name.split(" ")[0]} ${bands.join(" & ")}`;
  return page.name;
}

const monthOf = (iso: string) => monthName(iso.slice(0, 7));
const dayLabel = (iso: string) => `${WEEKDAYS[weekday(iso)]} ${Number(iso.slice(8))}`;

export interface PrintOptions {
  /** `YYYY-MM-DD`, the day the sheets were first used. */
  started: string;
  /** Daily sheets from the 17th only (the back). */
  fromHalf: boolean;
}

/** Every paper page for these pages and the month that holds `month`.
 * Daily: the front (1–16) and back (17–end) of each page together. */
export function paperPages(pages: SheetPage[], month: string, { started, fromHalf }: PrintOptions): PaperPage[] {
  const out: PaperPage[] = [];
  const each = (page: SheetPage, make: (base: Pick<PaperPage, "page" | "part" | "empty" | "title">) => void) => {
    const parts = splitPage(page);
    parts.forEach((part, i) => make({ page, part, empty: i === parts.length - 1 ? page.empty : 0, title: titleOf(page, part, parts.length) }));
  };
  const daily = pages.filter((p) => p.kind === "daily");
  const weekly = pages.filter((p) => p.kind === "weekly");
  const yearly = pages.filter((p) => p.kind === "monthly" || p.kind === "seasonal");

  const first = monthStart(month);
  const days: string[] = [];
  for (let d = first; d.slice(0, 7) === first.slice(0, 7); d = addDays(d, 1)) days.push(d);
  const halves = fromHalf ? [days.slice(16)] : [days.slice(0, 16), days.slice(16)];
  for (const page of daily) {
    each(page, (base) => {
      for (const half of halves) {
        out.push({ ...base, columns: dayColumns(half), count: halves.length > 1 ? 16 : half.length, when: monthOf(first), span: `${dayLabel(half[0])} – ${dayLabel(half[half.length - 1])}` });
      }
    });
  }
  if (weekly.length) {
    for (const start of weekBlocks(month, started, fromHalf)) {
      const end = addDays(start, 7 * WEEKS - 1);
      for (const page of weekly) {
        each(page, (base) => out.push({ ...base, columns: weekColumns(start), count: WEEKS, when: `${monthOf(start)} – ${monthOf(end)}`, span: `${dayAndMonth(start)} – ${dayAndMonth(end)}` }));
      }
    }
  }
  if (yearly.length) {
    const start = yearBlock(month, started);
    const when = `${monthOf(start)} – ${monthOf(monthAfter(start, 11))}`;
    for (const page of yearly) {
      const seasonal = page.kind === "seasonal";
      each(page, (base) => out.push({ ...base, columns: seasonal ? monthColumns(start, 3, 4) : monthColumns(start, 1, 12), count: seasonal ? 4 : 12, when, span: "" }));
    }
  }
  return out;
}

/** What the weekly and yearly sheets cover for this month, for the print list. */
export function kindSpan(kind: Exclude<SheetKind, "daily">, month: string, { started, fromHalf }: PrintOptions): string {
  if (kind === "weekly") {
    const blocks = weekBlocks(month, started, fromHalf);
    return writeSpan(blocks[0], addDays(blocks[blocks.length - 1], 7 * WEEKS - 1), { day: "numeric", month: "short", year: "2-digit" });
  }
  const first = yearBlock(month, started);
  return writeSpan(first, monthAfter(first, 11), { month: "short", year: "2-digit" });
}

/** The PDF's file name. */
export function sheetFileName(name: string, month: string, fromHalf: boolean): string {
  return `${name} – ${monthOf(month)}${fromHalf ? " (from 17th)" : ""}.pdf`;
}

/** Tasks print in lowercase; names in them (Q10, TV, vitamin D) stay as written. */
export const lowerFirst = (text: string) => (/^\p{Lu}[\p{Lu}\d]/u.test(text) ? text : text.slice(0, 1).toLowerCase() + text.slice(1));
