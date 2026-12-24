"use client";

import { useEffect, useRef, useState } from "react";
import { useData } from "@/data/DataProvider";
import { choicesOf, FIXED, isOwn, isShort, reordered, SECTIONS, STOOL_SHEET, type FixedSection, type OwnSection, type Section } from "./arrange";
import { Boxes, type BoxGroup } from "../parts/Boxes";
import { Icon } from "../parts/icons";
import { rowsOf } from "../parts/layout";
import { Hint } from "../parts/Message";
import { NotSaved } from "../parts/NotSaved";
import { Confirm, RecordTools, Sheet, useBackCloses } from "../parts/Sheet";
import { useCloseWhenGone, useInTurn, useStoreWhenHidden } from "../parts/useSaving";
import { TypeIcon, WordIcon } from "./stoolIcons";
import { band, BANDS, coloursFrom, choosePellets, choosePieces, chooseTime, hasDetails, PAPER, shorter, shown, timesFor, toggle, togglePaper, toggleType, TYPES, withStored, wordsOf, type Stool } from "./stool";
import { StoolRead } from "./StoolRead";
import { flip, useStoolSetup } from "./useStoolSetup";
import { clockOf, momentOf, write } from "../time";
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
  const [later, setLater] = useState(false);
  const [timing, setTiming] = useState(false);
  const [asking, setAsking] = useState(false);
  const [arranging, setArranging] = useState(false);
  const [editing, setEditing] = useState(fresh);
  const stool = { ...stored, ...edits } as Stool;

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
  const gone = !stored;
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
  useBackCloses(true, () => {
    leave();
    return false;
  });

  if (gone) return null;
  return (
    <>
      <Sheet
        title={stool.date === today ? "Stool" : `Stool, ${write(stool.date, { day: "numeric", month: "short" })}`}
        icon={<TypeIcon type={4} size={20} />}
        tone="stool"
        onClose={leave}
        // Done only ends the arranging then, and a Cancel beside it would seem to do the same.
        left={!arranging && <RecordTools fresh={fresh} editing={editing} onCancel={cancel} onDelete={() => setAsking(true)} onEdit={() => setEditing(true)} />}
      >
        {failed && <NotSaved onRetry={() => void store()} />}
        {editing ? (
          <>
            <section>
              <h3>
                Type
                <button className="time" aria-expanded={timing} onClick={() => setTiming(!timing)}>
                  <Icon name="clock" size={16} />
                  {clockOf(stool.logged_at)}
                </button>
              </h3>
              {timing && (
                <Wheels
                  clock={clockOf(stool.logged_at)}
                  onChange={(clock) => {
                    const moment = momentOf(stool.date, clock);
                    const ahead = Date.parse(moment) > Date.now();
                    setLater(ahead);
                    if (!ahead) change({ logged_at: moment });
                  }}
                />
              )}
              {timing && later && <Hint>That time hasn’t come yet, so it isn’t saved.</Hint>}
              <Types chosen={stool.bristol_scores} label={(type) => `Type ${type}`} onPick={(type) => change({ bristol_scores: toggleType(stool, type) })} />
            </section>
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
  const { options, preferences, nameOf, layout, failed, editChoices, offer } = useStoolSetup();
  const fixed = (section: FixedSection) => FIXED[section].filter((word) => !layout.off[section]?.includes(word));
  const paperWords = [...PAPER, ...options.filter((option) => option.kind === "paper").map((option) => String(option.label))];
  const offered = (section: OwnSection) => choicesOf(section, options, preferences).filter((choice) => choice.on).map((choice) => choice.label);
  const [floated] = useState(stool.floatation);
  const floats = [floated, ...choicesOf("how", options, preferences).filter((choice) => choice.kind === "floatation").map((choice) => choice.label)];
  const colours = coloursFrom(options, preferences);
  const one = (column: "size" | "color" | "floatation") => (word: string) => change({ [column]: stool[column] === word ? null : word });
  const chosen = wordsOf(stool, paperWords);
  // What it held when it was opened stays on offer, so a slip can be taken back.
  const [opened] = useState(chosen);
  const [open, setOpen] = useState(() => (Object.keys(opened) as Section[]).filter((section) => !STOOL_SHEET.folded.includes(section) || opened[section].length > 0));
  const holds = (section: Section, word: string) => opened[section].includes(word) || chosen[section].includes(word);
  const words = (section: Section, onOffer: string[]) => withStored(onOffer, [...opened[section], ...chosen[section]]);
  const parts: Record<Exclude<Section, "note">, Omit<BoxGroup, "chosen">> = {
    symptom: { words: words("symptom", offered("symptom")), onPick: (word) => change({ symptoms: toggle(stool.symptoms, word) }) },
    how: {
      words: words("how", offered("how")),
      onPick: (word) => (floats.includes(word) ? one("floatation")(word) : change({ characteristics: toggle(stool.characteristics, word) })),
    },
    pellets: { words: words("pellets", fixed("pellets")), inside: shorter, onPick: (word) => change(choosePellets(stool, word)) },
    pieces: { words: words("pieces", fixed("pieces")), inside: shorter, onPick: (word) => change(choosePieces(stool, word)) },
    size: { words: words("size", fixed("size")), inside: (word) => <WordIcon word={word} />, onPick: one("size") },
    colour: {
      words: words("colour", colours.words),
      row: 7,
      inside: (word) => (colours.swatch(word) ? <i className="swatch" style={{ background: colours.swatch(word) }} /> : shown(word)),
      onPick: one("color"),
    },
    paper: { words: words("paper", offered("paper")), onPick: (word) => change({ hygiene: togglePaper(stool.hygiene, word, paperWords) }) },
    washed: { words: words("washed", offered("washed")), onPick: (word) => change({ hygiene: toggle(stool.hygiene, word) }) },
    time: { words: timesFor(fixed("time"), [...opened.time, ...chosen.time]), row: 7, unit: "min", inside: (time) => time, onPick: (time) => change(chooseTime(stool, time)) },
  };
  // An archived section still shows on a stool that was opened with something in it.
  const sections = layout.order.filter((section) => (!layout.hidden.includes(section) || opened[section].length > 0) && (section === "note" || parts[section].words.length > 0));
  const part = (section: Section) =>
    section === "note" ? (
      <section key="note">
        <h3>Note</h3>
        <textarea
          className="note"
          aria-label="Note"
          rows={1}
          value={stool.note ?? ""}
          placeholder="Add a note"
          onChange={(event) => onNote(event.target.value)}
          onBlur={onNoteLeft}
        />
      </section>
    ) : (
      <Boxes
        key={section}
        heading={SECTIONS[section]}
        name={(word) => nameOf(section, word)}
        icon={(word) => <WordIcon word={word} />}
        chosen={chosen[section]}
        {...parts[section]}
        arranging={arranging}
        onHold={onHold}
        onArchive={(word) => void offer(section, word, false)}
        canArchive={(word) => !holds(section, word)}
        onMove={isOwn(section) ? (order) => editChoices(section, (now) => reordered(now, order)) : undefined}
        fold={STOOL_SHEET.folded.includes(section) ? { open: open.includes(section), onToggle: () => setOpen(flip(open, section, !open.includes(section))) } : undefined}
      />
    );
  const laid = rowsOf(sections, (section) => section !== "note" && isShort(section, parts[section].words.length)).map((row) =>
    row.length === 2 ? (
      <div key={row.join()} className="pair">
        {row.map(part)}
      </div>
    ) : (
      part(row[0])
    ),
  );
  return (
    <>
      {failed && <NotSaved />}
      {laid}
    </>
  );
}

export function Types({ chosen = [], label, onPick }: { chosen?: number[]; label: (type: number) => string; onPick: (type: number) => void }) {
  return (
    <>
      <div className="types">
        {TYPES.map((type) => (
          <button key={type} className={`t-${band(type)}`} aria-label={label(type)} aria-pressed={chosen.length ? chosen.includes(type) : undefined} onClick={() => onPick(type)}>
            <TypeIcon type={type} size={28} />
            {type}
          </button>
        ))}
      </div>
      <div className="bands" aria-hidden="true">
        <BandNames />
      </div>
    </>
  );
}

export const BandNames = () =>
  BANDS.map(({ band, name }) => (
    <span key={band} className={`t-${band}`}>
      {name}
    </span>
  ));
