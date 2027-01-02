import type { Fact } from "../parts/Facts";
import { clockOf, dayOf, throughDay, wholeDay, write } from "../time";
import { wordsOf } from "./signs";

/** What was written at one time. `created_at` is its moment, and some older ones have a title. */
export interface Entry {
  id: string;
  date: string;
  title: string | null;
  body: string;
  created_at: string;
}

/** The hour of an entry, or nothing when it was written down on another day than it is about: then its hour isn’t known. */
export const clockIn = ({ date, created_at }: Pick<Entry, "date" | "created_at">) => (dayOf(new Date(created_at)) === date ? clockOf(created_at) : "");

/** The entries of each day, as they came through it. Those without an hour come first. */
export function byDayFrom(entries: Entry[]): Map<string, Entry[]> {
  const days = new Map<string, Entry[]>();
  const place = (entry: Entry) => (clockIn(entry) ? throughDay(clockIn(entry)) : "");
  for (const entry of [...entries].sort((a, b) => place(a).localeCompare(place(b)) || a.created_at.localeCompare(b.created_at))) days.set(entry.date, [...(days.get(entry.date) ?? []), entry]);
  return days;
}

/** The first line of an entry, by which the list knows it. */
export const firstWords = ({ title, body }: Pick<Entry, "title" | "body">) => title?.trim() || wordsOf(body).split("\n")[0];

/** A part of a text with the words that were looked for in its middle. */
export interface Found {
  before: string;
  word: string;
  after: string;
}

/** How much of a line there is room for before the word, so that it is never cut off at the end of the line. */
const BEFORE = 20;
function findIn(text: string, wanted: string, cut: boolean): Found | null {
  const at = text.toLowerCase().indexOf(wanted.toLowerCase());
  if (at < 0) return null;
  let from = cut && at > BEFORE ? at - BEFORE : 0;
  // Begins with a whole word, unless that is the one looked for.
  while (from > 0 && from < at && !/\s/.test(text[from - 1])) from++;
  return { before: `${from > 0 ? "… " : ""}${text.slice(from, at)}`, word: text.slice(at, at + wanted.length), after: text.slice(at + wanted.length) };
}

/** Where an entry has what was looked for: in its first line, or else in the rest of it. */
export function search(entry: Entry, wanted: string): { in: "first" | "rest"; found: Found } | null {
  const first = findIn(firstWords(entry), wanted, false);
  if (first && first.before.length <= BEFORE) return { in: "first", found: first };
  const rest = findIn([entry.title, wordsOf(entry.body)].filter(Boolean).join(" ").replace(/\s+/g, " ").trim(), wanted, true);
  return rest && { in: "rest", found: rest };
}

/** The entries by month, the newest first. */
export function byMonth(entries: Entry[]): [string, Entry[]][] {
  const months = new Map<string, Entry[]>();
  const days = [...byDayFrom(entries)].sort(([a], [b]) => b.localeCompare(a));
  for (const [day, those] of days) months.set(day.slice(0, 7), [...(months.get(day.slice(0, 7)) ?? []), ...[...those].reverse()]);
  return [...months];
}

/** "Sat, 21:40", or only the weekday when the hour isn’t known. */
export const weekdayAndClock = (entry: Entry) => [write(entry.date, { weekday: "short" }), clockIn(entry)].filter(Boolean).join(", ");

/** What an entry holds, in words. */
export const entryFacts = (entry: Entry): Fact[] => [{ name: "Day", value: wholeDay(entry.date) }, { name: "Time", value: clockIn(entry) || "Unknown" }, ...(entry.title ? [{ name: "Title", value: entry.title }] : []), { name: "Entry", value: entry.body }];
