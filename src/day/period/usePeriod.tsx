import { useMemo } from "react";
import { useData } from "@/data/DataProvider";
import { AREAS } from "../areas";
import type { Things } from "../Calendar";
import { Card } from "../parts/Card";
import { Icon } from "../parts/icons";
import type { OnDay } from "../parts/onDay";
import { addDays, pastDay, pastDays } from "../time";

/** The first and last day of the latest period. A single day left out doesn't end it. */
export function latestOf(days: Set<string>): [string, string] | null {
  const last = [...days].sort().at(-1);
  if (!last) return null;
  let first = last;
  const before = () => [addDays(first, -1), addDays(first, -2)].find((day) => days.has(day));
  for (let day = before(); day; day = before()) first = day;
  return [first, last];
}

/** The days of the period, and its card on Diary: one line with the latest, which opens the calendar to tap the days in. */
export function usePeriod(today: string, onOpen: () => void): OnDay & { days: Set<string>; things: Things } {
  const { rows } = useData();
  const days = useMemo(() => new Set(rows("period_logs").map((row) => String(row.date))), [rows]);
  const things = useMemo((): Things => ({ tone: "period", kinds: [{ id: "period", name: AREAS.period.name, icon: (size) => <Icon name="blood" size={size} /> }], byDay: new Map([...days].map((day) => [day, [{ id: "period", says: "period" }]])) }), [days]);
  const latest = latestOf(days);
  const said = latest && (latest[0] === latest[1] ? pastDay(latest[1], today) : pastDays(...latest, today));
  return { days, things, card: <Card title={AREAS.period.name} icon={AREAS.period.icon} tone="period" note={said} onOpen={onOpen} />, sheets: null };
}
