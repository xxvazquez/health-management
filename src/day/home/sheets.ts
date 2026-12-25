import { addDays, daysBetween } from "../time";
import type { HomeTask, Repeat } from "./home";

// The printed sheets: A4 landscape, 9 mm circles for 8 mm stickers.
// Sizes are in points (the page is 842 × 595). Circles and the space around
// them never shrink: a page that gets too full goes on to another one.

export type SheetKind = "daily" | "weekly" | "monthly" | "seasonal";
export const SHEET_KINDS: SheetKind[] = ["daily", "weekly", "monthly", "seasonal"];
export const KIND_OF: Record<Repeat, SheetKind> = {
  daily: "daily",
  weekdays: "daily",
  weekly: "weekly",
  monthly: "monthly",
  quarterly: "seasonal",
  "twice-yearly": "seasonal",
};

export const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
export const DAY_LETTERS = "MTWTFSS";

export interface SheetSection {
  band: string;
  rows: HomeTask[];
}
export interface SheetPage {
  /** `kind/name`, the key its settings are stored under. */
  key: string;
  name: string;
  kind: SheetKind;
  icon: string | null;
  others: number;
  /** Has a shared task, so its settings are the household's, not yours. */
  shared: boolean;
  sections: SheetSection[];
}

export const CIRCLE = (9 * 72) / 25.4;
export const ROOM = 584.25 - 53.25 - 10;
export const HEADING = 23;
const PAD = 4.5;
export const PAIR = 5;
export const OTHER = 51;
export const WEEKS = 15;

// ---- dates: ISO strings, so time zones never shift a day ----

const toDate = (iso: string) => new Date(`${iso}T00:00:00Z`);
const toIso = (d: Date) => d.toISOString().slice(0, 10);

/** First day of the month n months away. */
export function addMonthsIso(iso: string, n: number): string {
  const d = toDate(iso);
  return toIso(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1)));
}
export const monthStart = (iso: string) => `${iso.slice(0, 7)}-01`;
/** 0 = Monday … 6 = Sunday. */
export const weekday = (iso: string) => (toDate(iso).getUTCDay() + 6) % 7;
export const weekStart = (iso: string) => addDays(iso, -weekday(iso));

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const monthName = (iso: string) => MONTHS[Number(iso.slice(5, 7)) - 1];
/** "Jan", "Sep": always three letters, as on the printed sheets. */
const shortMonth = (iso: string) => monthName(iso).slice(0, 3);

// ---- pages ----

export const taskDays = (task: HomeTask) => (task.days && task.days.length ? task.days : ALL_DAYS);

/** A printed page's own settings: its tab picture and write-in rows. */
export interface SheetPageSettings {
  icon?: string;
  writeIn?: number;
}

/** The household's settings per page key, from the shared rows: the newest
 * row wins when both partners saved the same page. */
export function sharedPageSettings(rows: { kind: string; name: string; icon: string | null; writeIn: number; updatedAt: string }[]): Record<string, SheetPageSettings & { updatedAt: string }> {
  const out: Record<string, SheetPageSettings & { updatedAt: string }> = {};
  for (const row of rows) {
    const key = `${row.kind}/${row.name}`;
    if (out[key] && out[key].updatedAt >= row.updatedAt) continue;
    out[key] = { icon: row.icon ?? undefined, writeIn: row.writeIn || undefined, updatedAt: row.updatedAt };
  }
  return out;
}

/** The printed pages, daily first. A task goes on the page of its
 * category under its section; tasks with the same section share
 * a band. Archived tasks are left off. A shared page takes the household's
 * settings (`shared`), a personal one yours (`settings`). */
export function sheetPages(tasks: HomeTask[], settings: Record<string, SheetPageSettings> = {}, shared: Record<string, SheetPageSettings> = {}): SheetPage[] {
  const pages = new Map<string, SheetPage>();
  for (const task of tasks) {
    if (task.archived) continue;
    const name = task.category.trim() || "Other";
    const kind = KIND_OF[task.repeat];
    const key = `${kind}/${name}`;
    let page = pages.get(key);
    if (!page) pages.set(key, (page = { key, name, kind, icon: null, others: 0, shared: false, sections: [] }));
    if (task.shared) page.shared = true;
    const band = task.section?.trim() ?? "";
    let section = page.sections.find((s) => s.band === band);
    if (!section) page.sections.push((section = { band, rows: [] }));
    section.rows.push(task.noteInApp ? { ...task, note: "" } : task);
  }
  for (const page of pages.values()) {
    const own = (page.shared ? shared : settings)[page.key];
    page.icon = own?.icon || null;
    page.others = own?.writeIn ?? 0;
  }
  return [...pages.values()].sort((a, b) => SHEET_KINDS.indexOf(a.kind) - SHEET_KINDS.indexOf(b.kind));
}

function textHeight(task: HomeTask): number {
  const lines = 1 + (task.name.length > 37 ? 1 : 0);
  const note = task.note?.trim() ?? "";
  const notes = note ? 1 + (note.length > 44 ? 1 : 0) : 0;
  return 11.2 * lines + (notes ? 2 + 8.85 * notes : 0) + 5;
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
  if (page.others * OTHER > left) {
    // The write-in rows never stand alone on a page. The last section goes with them, whole, unless the two
    // together are taller than a page; then a few of its tasks do.
    const last = current[current.length - 1];
    const height = (last.band ? HEADING : 0) + last.rows.reduce((sum, t) => sum + rowHeight(t), 0);
    if (current.length > 1 && height + page.others * OTHER <= ROOM) {
      parts.push(current.slice(0, -1));
      current = [last];
    } else {
      const moved = last.rows.length > 2 ? last.rows.splice(-2) : [];
      parts.push(current);
      current = [{ band: last.band, rows: moved }];
    }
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
  return days.map((date, i) => ({ small: shortMonth(date), bold: String(Number(date.slice(8))), line: i > 0 && date.slice(5, 7) !== days[i - 1].slice(5, 7), date, day: false }));
}

export function monthColumns(first: string, step: number, count: number): SheetColumn[] {
  const days = Array.from({ length: count }, (_, i) => addMonthsIso(first, step * i));
  return days.map((date, i) => ({ small: date.slice(0, 4), bold: shortMonth(date), line: i > 0 && date.slice(0, 4) !== days[i - 1].slice(0, 4), date, day: false }));
}

/** Whether a task that comes every so many days, weeks or months is on in the one around `date`. */
export function isOn({ repeat, every = 1, starts }: HomeTask, date: string): boolean {
  if (every < 2 || !starts) return true;
  const months = (iso: string) => 12 * Number(iso.slice(0, 4)) + Number(iso.slice(5, 7));
  const passed = repeat === "monthly" ? months(date) - months(starts) : repeat === "weekly" ? daysBetween(weekStart(starts), weekStart(date)) / 7 : daysBetween(starts, date);
  return passed % every === 0;
}

/** Is the task due in this column? Otherwise its circle is crossed out. `isHoliday` knows only the holidays its category has off. */
export function hasCircle(task: HomeTask, column: SheetColumn, index: number, isHoliday: (iso: string) => boolean): boolean {
  if (!isOn(task, column.date)) return false;
  if (column.day && isHoliday(column.date)) return false;
  if (column.day && !taskDays(task).includes(weekday(column.date))) return false;
  if (task.repeat === "weekdays") return weekday(column.date) < 5;
  if (task.repeat === "twice-yearly") return index % 2 === 0;
  return true;
}

// ---- blocks: weekly sheets hold 15 weeks, yearly ones 12 months, from the start date ----

export function weekBlock(iso: string, started: string): string {
  const first = weekStart(started);
  return addDays(first, 7 * WEEKS * Math.max(0, Math.floor(daysBetween(first, iso) / (7 * WEEKS))));
}

export function yearBlock(iso: string, started: string): string {
  const months = 12 * (Number(iso.slice(0, 4)) - Number(started.slice(0, 4))) + Number(iso.slice(5, 7)) - Number(started.slice(5, 7));
  return addMonthsIso(monthStart(started), 12 * Math.max(0, Math.floor(months / 12)));
}

/** The weekly blocks the printed days of a month fall in: usually one, two
 * when a block ends that month. */
export function weekBlocks(month: string, started: string, fromHalf: boolean): string[] {
  const first = monthStart(month);
  const last = addDays(addMonthsIso(first, 1), -1);
  const from = fromHalf ? addDays(first, 16) : first;
  return [...new Set([weekBlock(from, started), weekBlock(last, started)])];
}

// ---- one paper page ----

export interface PaperPage {
  page: SheetPage;
  part: SheetSection[];
  /** The last paper page of its page: carries the write-in rows. */
  last: boolean;
  title: string;
  columns: SheetColumn[];
  /** Grid columns: 16 for both halves of a daily page, so they line up. */
  count: number;
  when: string;
  span: string;
}

/** A page split over several paper pages is named after its own bands there. */
function titleOf(page: SheetPage, part: SheetSection[], parts: number): string {
  const bands = part.map((s) => s.band).filter(Boolean);
  if (parts > 1 && bands.length) return `${page.name.split(" ")[0]} ${bands.join(" & ")}`;
  return page.name;
}

const long = (iso: string) => `${monthName(iso)} ${iso.slice(0, 4)}`;
const short = (iso: string) => `${shortMonth(iso)} ${iso.slice(0, 4)}`;
const dayLabel = (iso: string) => `${WEEKDAYS[weekday(iso)]} ${Number(iso.slice(8))}`;
const dayMonth = (iso: string) => `${Number(iso.slice(8))} ${shortMonth(iso)}`;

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
  const each = (page: SheetPage, make: (base: Pick<PaperPage, "page" | "part" | "last" | "title">) => void) => {
    const parts = splitPage(page);
    parts.forEach((part, i) => make({ page, part, last: i === parts.length - 1, title: titleOf(page, part, parts.length) }));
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
        out.push({ ...base, columns: dayColumns(half), count: halves.length > 1 ? 16 : half.length, when: long(first), span: `${dayLabel(half[0])} – ${dayLabel(half[half.length - 1])}` });
      }
    });
  }
  if (weekly.length) {
    for (const start of weekBlocks(month, started, fromHalf)) {
      const end = addDays(start, 7 * WEEKS - 1);
      for (const page of weekly) {
        each(page, (base) => out.push({ ...base, columns: weekColumns(start), count: WEEKS, when: `${short(start)} – ${short(end)}`, span: `${dayMonth(start)} – ${dayMonth(end)}` }));
      }
    }
  }
  if (yearly.length) {
    const start = yearBlock(month, started);
    const when = `${short(start)} – ${short(addMonthsIso(start, 11))}`;
    for (const page of yearly) {
      const seasonal = page.kind === "seasonal";
      each(page, (base) => out.push({ ...base, columns: seasonal ? monthColumns(start, 3, 4) : monthColumns(start, 1, 12), count: seasonal ? 4 : 12, when, span: "" }));
    }
  }
  return out;
}

/** What each kind's sheets cover for this month, for the print list. */
export function kindSpan(kind: SheetKind, month: string, { started, fromHalf }: PrintOptions): string {
  if (kind === "daily") return fromHalf ? `${long(month)}, from the 17th` : long(month);
  if (kind === "weekly") {
    const blocks = weekBlocks(month, started, fromHalf);
    return `${dayMonth(blocks[0])} ${blocks[0].slice(0, 4)} – ${dayMonth(addDays(blocks[blocks.length - 1], 7 * WEEKS - 1))} ${addDays(blocks[blocks.length - 1], 7 * WEEKS - 1).slice(0, 4)}`;
  }
  const first = yearBlock(month, started);
  return `${short(first)} – ${short(addMonthsIso(first, 11))}`;
}

/** Does a new block of this kind start in the month? Daily sheets always do. */
export function startsIn(kind: SheetKind, month: string, started: string): boolean {
  if (kind === "daily") return true;
  const first = monthStart(month);
  const next = addMonthsIso(first, 1);
  if (kind === "weekly") {
    const block = weekBlock(addDays(next, -1), started);
    return block >= first && block < next;
  }
  return yearBlock(first, started) === first;
}

/** The PDF's file name. */
export function sheetFileName(month: string, fromHalf: boolean): string {
  return `Home sheets – ${long(month)}${fromHalf ? " (from 17th)" : ""}.pdf`;
}

/** Tasks print in lowercase; names inside them (Q10, vitamin D) stay as written. */
export const lowerFirst = (text: string) => text.slice(0, 1).toLowerCase() + text.slice(1);
