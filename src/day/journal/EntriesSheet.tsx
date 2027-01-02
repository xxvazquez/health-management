"use client";

import { useDeferredValue, useState } from "react";
import { AREAS } from "../areas";
import { Quiet } from "../parts/Message";
import { Row, Tile, When } from "../parts/Row";
import { Icon } from "../parts/icons";
import { SearchBox } from "../parts/SearchBox";
import { Section } from "../parts/Section";
import { Sheet, Tools } from "../parts/Sheet";
import { menuMonth, pastDay } from "../time";
import { byMonth, firstWords, search, weekdayAndClock, type Entry, type Found } from "./journal";

const Marked = ({ before, word, after }: Found) => (
  <>
    {before}
    <mark>{word}</mark>
    {after}
  </>
);

/** Every entry by month, the newest first, and a search in all their words. */
export function EntriesSheet({ entries, today, onAdd, onOpen, onClose }: { entries: Entry[]; today: string; onAdd: () => void; onOpen: (entry: Entry) => void; onClose: () => void }) {
  const [typed, setTyped] = useState("");
  const wanted = useDeferredValue(typed).trim();
  const shown = wanted ? entries.filter((entry) => search(entry, wanted)) : entries;
  const line = (entry: Entry) => {
    const match = wanted ? search(entry, wanted) : null;
    return (
      <Row
        key={entry.id}
        picture={<Tile icon={AREAS.journal.icon} />}
        name={match?.in === "first" ? <Marked {...match.found} /> : firstWords(entry)}
        note={match?.in === "rest" ? <Marked {...match.found} /> : weekdayAndClock(entry)}
        end={<When>{pastDay(entry.date, today)}</When>}
        onClick={() => onOpen(entry)}
      />
    );
  };
  return (
    <Sheet
      steady
      title={AREAS.journal.name}
      icon={null}
      tone="journal"
      onClose={onClose}
      left={
        <Tools>
          <button aria-label="Write an entry" onClick={onAdd}>
            <Icon name="plus" />
          </button>
        </Tools>
      }
    >
      {entries.length > 0 && <SearchBox label="Search your entries" text={typed} onText={setTyped} />}
      {byMonth(shown).map(([month, those]) => (
        <Section key={`${month} ${wanted !== ""}`} heading={menuMonth(month, today)} keep={null}>
          {those.map(line)}
        </Section>
      ))}
      {shown.length === 0 && <Quiet>{entries.length ? `No entry with “${wanted}”.` : "Nothing is written yet."}</Quiet>}
    </Sheet>
  );
}
