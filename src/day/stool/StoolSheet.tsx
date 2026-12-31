"use client";

import { useEffect, useRef, useState } from "react";
import { useData } from "@/data/DataProvider";
import { choicesOf, FIXED, isOwn, reordered, SECTIONS, STOOL_SHEET, type FixedSection, type OwnSection, type Section as Part } from "./arrange";
import { Boxes, type BoxGroup } from "../parts/Boxes";
import { Icon } from "../parts/icons";
import { Hint } from "../parts/Message";
import { Note } from "../parts/Note";
import { NotSaved } from "../parts/NotSaved";
import { Section } from "../parts/Section";
import { Confirm, RecordTools, Sheet } from "../parts/Sheet";
import { Things, type ThingGroup } from "../parts/Things";
import { useCloseWhenGone, useInTurn, useStoreWhenHidden } from "../parts/useSaving";
import { SizeIcon, StoolIcon, TypeIcon, WordIcon } from "./stoolIcons";
import { band, BANDS, coloursFrom, choosePellets, choosePieces, chooseTime, clockIn, hasDetails, paperWordsOf, shorter, timed, timesFor, toggle, togglePaper, toggleType, TYPES, withStored, wordsOf, type Stool } from "./stool";
import { StoolRead } from "./StoolRead";
import { useStoolSetup } from "./useStoolSetup";
import { addDays, earlierDay, isAfterMidnight, namedDay } from "../time";
import { Wheels } from "../parts/Wheels";

const NOTE_REST_MS = 700;

/** One stool. A new one can be filled in at once, every tap saved as it is
 * made. A saved one opens to read, so that no tap changes it by accident. */
export function StoolSheet({ id, fresh, today, onClose }: { id: string; fresh: boolean; today: string; onClose: () => void }) {
  const { rows, save } = useData();
  const stored = rows("stool_logs").find((row) => row.id === id) as Stool | undefined;
  const [edits, setEdits] = useState<Partial<Stool>>({});
  const latest = useRef(edits);
  const noteRest = useRef(0);
  const { failed, inTurn } = useInTurn();
  /** A time that can't be saved, because it is still to come. */
  const [later, setLater] = useState<string | null>(null);
  const [timing, setTiming] = useState(false);
  const [asking, setAsking] = useState(false);
  const [arranging, setArranging] = useState(false);
  const [editing, setEditing] = useState(fresh);
  const gone = !stored;
  const stool = { ...stored, ...edits } as Stool;
  const day = !gone && earlierDay(stool.date, today);

  const show = (next: Partial<Stool>) => {
    latest.current = next;
    setEdits(next);
  };
  /** Saves what isn't yet. Whatever fails stays on screen for the next try. */
  const store = () =>
    inTurn(async () => {
      const now = latest.current;
      if (Object.keys(now).length === 0) return true;
      const values = "note" in now ? { ...now, note: now.note?.trim() ? now.note : null } : now;
      await save([{ table: "stool_logs", edit: { ...values, id } }]);
      show(Object.fromEntries(Object.entries(latest.current).filter(([column, value]) => value !== now[column])));
      return true;
    });
  const change = (patch: Partial<Stool>) => {
    show({ ...latest.current, ...patch });
    void store();
  };
  useStoreWhenHidden(store);
  useEffect(() => () => window.clearTimeout(noteRest.current), []);
  useCloseWhenGone(gone, onClose);

  const done = async () => {
    window.clearTimeout(noteRest.current);
    if (await store()) onClose();
  };
  const remove = async () => {
    setAsking(false);
    window.clearTimeout(noteRest.current);
    const removed = await inTurn(async () => {
      await save([{ table: "stool_logs", remove: { id } }]);
      return true;
    });
    if (removed) onClose();
  };
  /** Ends the arranging first, then closes. */
  const leave = () => (arranging ? setArranging(false) : void done());
  const cancel = () => (hasDetails(stool) ? setAsking(true) : void remove());

  if (gone) return null;
  return (
    <>
      <Sheet
        title="Stool"
        icon={<StoolIcon />}
        tone="stool"
        onClose={leave}
        // Done only ends the arranging then, and a Cancel beside it would seem to do the same.
        left={!arranging && <RecordTools fresh={fresh} editing={editing} onCancel={cancel} onDelete={() => setAsking(true)} onEdit={() => setEditing(true)} />}
      >
        {failed && <NotSaved onRetry={() => void store()} />}
        {editing ? (
          <>
            <Section
              heading="Type"
              end={
                <button
                  className="time"
                  aria-expanded={timing}
                  onClick={() => {
                    setTiming(!timing);
                    setLater(null);
                  }}
                >
                  <Icon name="clock" size={16} />
                  {day && `${day}, `}
                  {clockIn(stool)}
                </button>
              }
            >
              {timing && (
                <Wheels
                  clock={clockIn(stool)}
                  onChange={(clock) => {
                    const moment = timed(stool, clock);
                    const ahead = Date.parse(moment.logged_at) > Date.now();
                    setLater(ahead ? clock : null);
                    if (!ahead) change(moment);
                  }}
                />
              )}
              {timing && later && <Hint>Not saved: {isAfterMidnight(later) ? `${later} still belongs to the evening before. Add it on ${namedDay(addDays(stool.date, -1))}.` : "that time hasn’t come yet."}</Hint>}
              <Types chosen={stool.bristol_scores} label={(type) => `Type ${type}`} onPick={(type) => change({ bristol_scores: toggleType(stool, type) })} />
            </Section>
            <Details
              stool={stool}
              change={change}
              arranging={arranging}
              onHold={() => setArranging(true)}
              onNote={(note) => {
                show({ ...latest.current, note });
                window.clearTimeout(noteRest.current);
                noteRest.current = window.setTimeout(() => void store(), NOTE_REST_MS);
              }}
              onNoteLeft={() => void store()}
            />
          </>
        ) : (
          <StoolRead stool={stool} />
        )}
      </Sheet>
      {asking && <Confirm {...(fresh ? { question: "Discard this stool?", action: "Discard", refuse: "Keep editing" } : { question: "Delete this stool?", action: "Delete" })} onYes={() => void remove()} onNo={() => setAsking(false)} />}
    </>
  );
}

/** The sections below the types, as the person arranged them. */
function Details({ stool, change, arranging, onHold, onNote, onNoteLeft }: { stool: Stool; change: (patch: Partial<Stool>) => void; arranging: boolean; onHold: () => void; onNote: (note: string) => void; onNoteLeft: () => void }) {
  const { options, preferences, nameOf, layout, failed, editChoices } = useStoolSetup();
  const fixed = (section: FixedSection) => FIXED[section].filter((word) => !layout.off[section]?.includes(word));
  const paperWords = paperWordsOf(options);
  const offered = (section: OwnSection) => choicesOf(section, options, preferences).filter((choice) => choice.on).map((choice) => choice.label);
  const [floated] = useState(stool.floatation);
  const floats = [floated, ...choicesOf("how", options, preferences).filter((choice) => choice.kind === "floatation").map((choice) => choice.label)];
  const colours = coloursFrom(options, preferences);
  const one = (column: "size" | "color" | "floatation") => (word: string) => change({ [column]: stool[column] === word ? null : word });
  const chosen = wordsOf(stool, paperWords);
  // What it held when it was opened stays on offer, so a slip can be taken back.
  const [opened] = useState(chosen);
  const words = (section: Part, onOffer: string[]) => withStored(onOffer, [...opened[section], ...chosen[section]]);
  const parts: Record<Exclude<Part, "note">, Omit<BoxGroup & ThingGroup, "chosen">> = {
    symptom: { words: words("symptom", offered("symptom")), onPick: (word) => change({ symptoms: toggle(stool.symptoms, word) }) },
    how: {
      words: words("how", offered("how")),
      onPick: (word) => (floats.includes(word) ? one("floatation")(word) : change({ characteristics: toggle(stool.characteristics, word) })),
    },
    pellets: { words: words("pellets", []), inside: shorter, onPick: (word) => change(choosePellets(stool, word)) },
    pieces: { words: words("pieces", []), inside: shorter, onPick: (word) => change(choosePieces(stool, word)) },
    size: { words: words("size", fixed("size")), icon: (word) => <SizeIcon size={word} />, onPick: one("size") },
    colour: {
      words: words("colour", colours.words),
      icon: (word) => (colours.swatch(word) ? <i className="swatch" style={{ background: colours.swatch(word) }} /> : <WordIcon word={word} />),
      onPick: one("color"),
    },
    paper: { words: words("paper", offered("paper")), onPick: (word) => change({ hygiene: togglePaper(stool.hygiene, word, paperWords) }) },
    washed: { words: words("washed", offered("washed")), onPick: (word) => change({ hygiene: toggle(stool.hygiene, word) }) },
    time: { words: timesFor(fixed("time"), [...opened.time, ...chosen.time]), unit: "min", inside: (time) => time, onPick: (time) => change(chooseTime(stool, time)) },
  };
  // An archived section still shows on a stool that was opened with something in it.
  const sections = layout.order.filter((section) => (!layout.hidden.includes(section) || opened[section].length > 0) && (section === "note" || parts[section].words.length > 0));
  const part = (section: Part) => {
    if (section === "note") return <Note key="note" note={stool.note ?? ""} onNote={onNote} onLeft={onNoteLeft} />;
    const group = {
      heading: SECTIONS[section],
      name: (word: string) => nameOf(section, word),
      chosen: chosen[section],
      ...parts[section],
      arranging,
      onHold,
      onMove: isOwn(section) ? (order: string[]) => editChoices(section, (now) => reordered(now, order)) : undefined,
      closed: STOOL_SHEET.folded.includes(section) && opened[section].length === 0,
      // One that starts closed goes by what the stool has.
      keep: STOOL_SHEET.folded.includes(section) ? null : undefined,
    };
    // What has a name is a row, as in Routines. A number says all by itself, so it is in a box.
    return parts[section].inside ? <Boxes key={section} {...group} /> : <Things key={section} beside={section !== "how" || ((word) => floats.includes(word))} icon={(word) => <WordIcon word={word} />} {...group} />;
  };
  return (
    <>
      {failed && <NotSaved />}
      {sections.map(part)}
    </>
  );
}

export function Types({ chosen = [], label, onPick }: { chosen?: number[]; label: (type: number) => string; onPick: (type: number) => void }) {
  return (
    <>
      <div className="bands" aria-hidden="true">
        <BandNames />
      </div>
      <div className="types">
        {TYPES.map((type) => (
          <button key={type} className={`t-${band(type)}`} aria-label={label(type)} aria-pressed={chosen.length ? chosen.includes(type) : undefined} onClick={() => onPick(type)}>
            <span className="tile">
              <TypeIcon type={type} size={28} />
            </span>
            {type}
          </button>
        ))}
      </div>
    </>
  );
}

const BandNames = () =>
  BANDS.map(({ band, name }) => (
    <span key={band} className={`t-${band}`}>
      {name}
    </span>
  ));
