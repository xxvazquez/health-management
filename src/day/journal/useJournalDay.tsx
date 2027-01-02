import { useMemo, useState } from "react";
import { useData } from "@/data/DataProvider";
import { AREAS } from "../areas";
import type { Things } from "../Calendar";
import { Card, useFolding } from "../parts/Card";
import { DayBox } from "../parts/DayBox";
import type { Chosen, OnDay } from "../parts/onDay";
import { Icon } from "../parts/icons";
import { useCloseWhenGone } from "../parts/useSaving";
import { useAdding } from "../parts/useWord";
import { EntriesSheet } from "./EntriesSheet";
import { EntrySheet } from "./EntrySheet";
import { byDayFrom, clockIn, type Entry } from "./journal";
import type { Lock } from "./useLock";

const KINDS: Things["kinds"] = [{ id: "entry", icon: (size) => <Icon name="journal" size={size} /> }];

const saysOf = (entry: Entry) => ["Entry", clockIn(entry)].filter(Boolean).join(" at ");

/** The journal on Diary: a week with a box for each entry, and never a word of it. The list in its header has all of them, and the plus begins one. */
export function useJournalDay({ today, dayNow, record, week, tools, line, onTrends, lock }: Pick<Chosen, "today" | "dayNow" | "record" | "week" | "tools" | "line" | "onTrends"> & { lock: Lock }): OnDay & { things: Things } {
  const { rows } = useData();
  const entries = rows("journal_entries") as unknown as Entry[];
  const byDay = useMemo(() => byDayFrom(entries), [entries]);
  const things = useMemo((): Things => ({ tone: "journal", kinds: KINDS, byDay: new Map([...byDay].map(([date, those]) => [date, those.map((entry) => ({ id: "entry", text: clockIn(entry), says: saysOf(entry) }))])) }), [byDay]);
  const [listed, setListed] = useState(false);
  const [opened, setOpened] = useState<string | null>(null);
  const { adding, field, toggle, close } = useAdding<HTMLDivElement>();
  const folding = useFolding("journal");
  const leave = () => {
    setOpened(null);
    close();
  };
  useCloseWhenGone(lock.locked, () => {
    leave();
    setListed(false);
  });
  const write = () => record(() => lock.open(toggle));
  return {
    card: (
      <Card
        title={AREAS.journal.name}
        icon={AREAS.journal.icon}
        tone="journal"
        tools={
          <>
            {tools}
            <button className="icon" aria-label="All entries" onClick={() => lock.open(() => setListed(true))}>
              <Icon name="list" />
            </button>
            <button className="icon" aria-label="Write in the journal" onClick={write}>
              <Icon name="plus" />
            </button>
          </>
        }
        onTrends={onTrends}
        {...folding}
      >
        {week((date) => byDay.get(date)?.map((entry) => <DayBox key={entry.id} icon={<Icon name="journal" size={18} />} text={clockIn(entry)} says={saysOf(entry)} onOpen={() => lock.open(() => setOpened(entry.id))} />))}
        {line}
      </Card>
    ),
    things,
    sheets: !lock.locked && (
      <>
        {listed && <EntriesSheet entries={entries} today={today} onAdd={write} onOpen={({ id }) => setOpened(id)} onClose={() => setListed(false)} />}
        {(adding || opened) && <EntrySheet key={opened} id={opened ?? undefined} day={dayNow()} today={today} field={field} onClose={leave} />}
      </>
    ),
  };
}
