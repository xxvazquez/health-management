"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useData } from "@/data/DataProvider";
import { choicesOf, FITS_BESIDE, FIXED, layoutFrom, rowsOf, SECTIONS, type FixedSection, type OwnSection, type Section } from "./arrange";
import { Icon, TypeIcon, WordIcon } from "./icons";
import { Confirm, Sheet, useBackCloses } from "./Sheet";
import { band, coloursFrom, choosePellets, choosePieces, chooseTime, hasDetails, PAPER, pelletsOf, piecesOf, shown, timeOf, timesFor, toggle, togglePaper, toggleType, withStored, type Stool } from "./stool";
import { clockOf, momentOf, write } from "./time";
import { Wheels } from "./Wheels";

const NOTE_REST_MS = 700;

/** One stool: every tap is saved as it is made. */
export function StoolSheet({ id, fresh, today, onClose }: { id: string; fresh: boolean; today: string; onClose: () => void }) {
  const { rows, save } = useData();
  const stored = rows("stool_logs").find((row) => row.id === id) as Stool | undefined;
  const [edits, setEdits] = useState<Partial<Stool>>({});
  const latest = useRef(edits);
  const queue = useRef<Promise<boolean>>(Promise.resolve(true));
  const noteRest = useRef(0);
  const [failed, setFailed] = useState(false);
  const [later, setLater] = useState(false);
  const [timing, setTiming] = useState(false);
  const [asking, setAsking] = useState(false);
  const stool = { ...stored, ...edits } as Stool;

  const show = (next: Partial<Stool>) => {
    latest.current = next;
    setEdits(next);
  };
  /** Saves what isn't yet. Whatever fails stays on screen for the next try. */
  const store = (): Promise<boolean> => {
    queue.current = queue.current.then(async () => {
      const now = latest.current;
      if (Object.keys(now).length === 0) return true;
      const values = "note" in now ? { ...now, note: now.note?.trim() ? now.note : null } : now;
      try {
        await save([{ table: "stool_logs", edit: { ...values, id } }]);
        setFailed(false);
        show(Object.fromEntries(Object.entries(latest.current).filter(([column, value]) => value !== now[column])));
        return true;
      } catch {
        setFailed(true);
        return false;
      }
    });
    return queue.current;
  };
  const change = (patch: Partial<Stool>) => {
    show({ ...latest.current, ...patch });
    void store();
  };
  const latestStore = useRef(store);
  useEffect(() => {
    latestStore.current = store;
  });
  useEffect(() => {
    const leaving = () => document.visibilityState === "hidden" && void latestStore.current();
    document.addEventListener("visibilitychange", leaving);
    return () => {
      document.removeEventListener("visibilitychange", leaving);
      window.clearTimeout(noteRest.current);
    };
  }, []);

  // Deleted elsewhere while it was open here.
  const gone = !stored;
  useEffect(() => {
    if (gone) onClose();
  }, [gone, onClose]);

  const done = async () => {
    window.clearTimeout(noteRest.current);
    if (await store()) onClose();
  };
  const remove = async () => {
    setAsking(false);
    window.clearTimeout(noteRest.current);
    await queue.current;
    try {
      await save([{ table: "stool_logs", remove: { id } }]);
      onClose();
    } catch {
      setFailed(true);
    }
  };
  const cancel = () => (hasDetails(stool) ? setAsking(true) : void remove());
  useBackCloses(true, () => {
    void done();
    return false;
  });

  if (gone) return null;
  return (
    <>
      <Sheet
        title={stool.date === today ? "Stool" : `Stool, ${write(stool.date, { day: "numeric", month: "short" })}`}
        icon={<TypeIcon type={4} size={20} />}
        tone="stool"
        onClose={() => void done()}
        left={fresh && <button onClick={cancel}>Cancel</button>}
        right={
          <button onClick={() => void done()}>
            Done
          </button>
        }
      >
        {failed && (
          <p className="failed" role="alert">
            Not saved. <button onClick={() => void store()}>Try again</button>
          </p>
        )}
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
          {timing && later && (
            <p className="hint" role="alert">
              That time hasn’t come yet, so it isn’t saved.
            </p>
          )}
          <Types chosen={stool.bristol_scores} label={(type) => `Type ${type}`} onPick={(type) => change({ bristol_scores: toggleType(stool, type) })} />
        </section>
        <Details
          stool={stool}
          change={change}
          onNote={(note) => {
            show({ ...latest.current, note });
            window.clearTimeout(noteRest.current);
            noteRest.current = window.setTimeout(() => void store(), NOTE_REST_MS);
          }}
          onNoteLeft={() => void store()}
        />
        {!fresh && (
          <button className="delete" onClick={() => setAsking(true)}>
            Delete
          </button>
        )}
      </Sheet>
      {asking && <Confirm question="Delete this stool?" action="Delete" onYes={() => void remove()} onNo={() => setAsking(false)} />}
    </>
  );
}

/** The sections below the types, as the person arranged them. */
function Details({ stool, change, onNote, onNoteLeft }: { stool: Stool; change: (patch: Partial<Stool>) => void; onNote: (note: string) => void; onNoteLeft: () => void }) {
  const { rows } = useData();
  const [options, preferences] = [rows("stool_options"), rows("user_preferences")[0]];
  const layout = layoutFrom(preferences);
  const hygiene = stool.hygiene ?? [];
  const fixed = (section: FixedSection) => FIXED[section].filter((word) => !layout.off[section]?.includes(word));
  const paperWords = [...PAPER, ...options.filter((option) => option.kind === "paper").map((option) => String(option.label))];
  const offered = (section: OwnSection) => choicesOf(section, options, preferences).filter((choice) => choice.on).map((choice) => choice.label);
  const floats = choicesOf("how", options, preferences).filter((choice) => choice.kind === "floatation").map((choice) => choice.label);
  const colours = coloursFrom(options, preferences);
  const one = (column: "size" | "color" | "floatation") => (word: string) => change({ [column]: stool[column] === word ? null : word });
  /** Everything a section offers and whatever this stool holds besides. */
  const parts: Record<Exclude<Section, "note">, Part> = {
    symptom: { words: withStored(offered("symptom"), stool.symptoms ?? []), chosen: stool.symptoms ?? [], onPick: (word) => change({ symptoms: toggle(stool.symptoms, word) }) },
    how: {
      words: withStored(offered("how"), [...(stool.characteristics ?? []), stool.floatation]),
      chosen: [...(stool.characteristics ?? []), stool.floatation],
      onPick: (word) => (floats.includes(word) || stool.floatation === word ? one("floatation")(word) : change({ characteristics: toggle(stool.characteristics, word) })),
    },
    pellets: { words: withStored(fixed("pellets"), [pelletsOf(stool)]), chosen: [pelletsOf(stool)], inside: shorter, onPick: (word) => change(choosePellets(stool, word)) },
    pieces: { words: withStored(fixed("pieces"), [piecesOf(stool)]), chosen: [piecesOf(stool)], inside: shorter, onPick: (word) => change(choosePieces(stool, word)) },
    size: { words: withStored(fixed("size"), [stool.size]), chosen: [stool.size], onPick: one("size") },
    colour: {
      words: withStored(colours.words, [stool.color]),
      chosen: [stool.color],
      row: 7,
      inside: (word) => (colours.swatch(word) ? <i className="swatch" style={{ background: colours.swatch(word) }} /> : shown(word)),
      onPick: one("color"),
    },
    paper: { words: withStored(offered("paper"), hygiene.filter((word) => paperWords.includes(word))), chosen: hygiene, row: 4, onPick: (word) => change({ hygiene: togglePaper(stool.hygiene, word, paperWords) }) },
    washed: { words: withStored(offered("washed"), hygiene.filter((word) => !paperWords.includes(word))), chosen: hygiene, row: 4, onPick: (word) => change({ hygiene: toggle(stool.hygiene, word) }) },
    time: { words: timesFor(stool, fixed("time")), chosen: [timeOf(stool)], row: 7, inside: (time) => time, onPick: (time) => change(chooseTime(stool, time)) },
  };
  // A hidden section still shows on a stool that was opened with something in it.
  const holds = (section: Section) => (section === "note" ? Boolean(stool.note) : parts[section].words.some((word) => parts[section].chosen.includes(word)));
  const [held] = useState(() => layout.hidden.filter(holds));
  const sections = layout.order.filter((section) => (!layout.hidden.includes(section) || held.includes(section)) && (section === "note" || parts[section].words.length > 0));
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
      <Boxes key={section} heading={SECTIONS[section]} {...parts[section]} />
    );
  return rowsOf(sections, layout.beside, (section) => section !== "note" && section in parts && parts[section].words.length <= FITS_BESIDE).map((row) =>
          row.length === 2 ? (
            <div key={row.join()} className="pair">
              {row.map(part)}
            </div>
          ) : (
            part(row[0])
          ),
        );
}

/** One group of choices. Every choice is a box of the same size, with an icon
 * and its word below, or with `inside` in it. Four in a row leave longer words
 * on one line; seven line up with the types. */
interface Part {
  words: string[];
  chosen: (string | null | undefined)[];
  inside?: (word: string) => ReactNode;
  row?: 4 | 5 | 7;
  onPick: (word: string) => void;
}
function Boxes({ heading, words, chosen, inside, row = 5, onPick }: Part & { heading: string }) {
  return (
    <section>
      <h3>{heading}</h3>
      <div className={`tiles row${row}`} role="group" aria-label={heading}>
        {words.map((word) => (
          <button key={word} aria-label={shown(word)} aria-pressed={chosen.includes(word)} onClick={() => onPick(word)}>
            <span className="tile">{inside ? inside(word) : <WordIcon word={word} />}</span>
            {!inside && shown(word)}
          </button>
        ))}
      </div>
    </section>
  );
}

const shorter = (value: string) => value.replace(/^More than /, ">").replace(/ (pellets?|pieces)$/, "");

export function Types({ chosen = [], label, onPick }: { chosen?: number[]; label: (type: number) => string; onPick: (type: number) => void }) {
  return (
    <>
      <div className="types">
        {[1, 2, 3, 4, 5, 6, 7].map((type) => (
          <button key={type} className={`t-${band(type)}`} aria-label={label(type)} aria-pressed={chosen.length ? chosen.includes(type) : undefined} onClick={() => onPick(type)}>
            <TypeIcon type={type} size={28} />
            {type}
          </button>
        ))}
      </div>
      <div className="bands" aria-hidden="true">
        <span className="t-hard">Hard</span>
        <span className="t-usual">Usual</span>
        <span className="t-loose">Loose</span>
      </div>
    </>
  );
}
