"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useData } from "@/data/DataProvider";
import { Icon, TypeIcon, WordIcon } from "./icons";
import { Confirm, Sheet, useBackCloses } from "./Sheet";
import { band, choosePellets, choosePieces, chooseTime, hasDetails, PAPER, PELLETS, PIECES, pelletsOf, piecesOf, shown, SIZES, timeOf, timesFor, toggle, togglePaper, toggleType, WASHED, withStored, type Choices, type Stool } from "./stool";
import { clockOf, momentOf, write } from "./time";
import { Wheels } from "./Wheels";

const NOTE_REST_MS = 700;

/** One stool: every tap is saved as it is made. */
export function StoolSheet({ id, fresh, today, choices, onClose }: { id: string; fresh: boolean; today: string; choices: Choices; onClose: () => void }) {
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
  const hygiene = stool.hygiene ?? [];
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
        <Boxes heading="With it" words={withStored(choices.symptom, stool.symptoms ?? [])} chosen={stool.symptoms ?? []} onPick={(word) => change({ symptoms: toggle(stool.symptoms, word) })} />
        <Boxes
          heading="How it was"
          words={[...withStored(choices.characteristic, stool.characteristics ?? []), ...withStored(choices.floatation, [stool.floatation])]}
          chosen={[...(stool.characteristics ?? []), stool.floatation]}
          onPick={(word) =>
            choices.floatation.includes(word) || stool.floatation === word ? change({ floatation: stool.floatation === word ? null : word }) : change({ characteristics: toggle(stool.characteristics, word) })
          }
        />
        <Boxes heading="Pellets" words={withStored(PELLETS, [pelletsOf(stool)])} chosen={[pelletsOf(stool)]} inside={shorter} onPick={(word) => change(choosePellets(stool, word))} />
        <div className="pair">
          <Boxes heading="Pieces" words={withStored(PIECES, [piecesOf(stool)])} chosen={[piecesOf(stool)]} inside={shorter} onPick={(word) => change(choosePieces(stool, word))} />
          <Boxes heading="Size" words={withStored(SIZES, [stool.size])} chosen={[stool.size]} onPick={(word) => change({ size: stool.size === word ? null : word })} />
        </div>
        <Boxes
          heading="Colour"
          row={7}
          words={withStored(choices.color, [stool.color])}
          chosen={[stool.color]}
          inside={(word) => (choices.swatch(word) ? <i className="swatch" style={{ background: choices.swatch(word) }} /> : shown(word))}
          onPick={(word) => change({ color: stool.color === word ? null : word })}
        />
        <Boxes heading="Paper" row={4} words={PAPER} chosen={hygiene} onPick={(word) => change({ hygiene: togglePaper(stool.hygiene, word) })} />
        <Boxes heading="Washed" row={4} words={withStored(WASHED, hygiene.filter((word) => !PAPER.includes(word)))} chosen={hygiene} onPick={(word) => change({ hygiene: toggle(stool.hygiene, word) })} />
        <Boxes heading="Time" row={7} words={timesFor(stool)} chosen={[timeOf(stool)]} inside={(time) => time} onPick={(time) => change(chooseTime(stool, time))} />
        <section>
          <h3>Note</h3>
          <textarea
            className="note"
            aria-label="Note"
            rows={1}
            value={stool.note ?? ""}
            placeholder="Add a note"
            onChange={(event) => {
              show({ ...latest.current, note: event.target.value });
              window.clearTimeout(noteRest.current);
              noteRest.current = window.setTimeout(() => void store(), NOTE_REST_MS);
            }}
            onBlur={() => void store()}
          />
        </section>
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

/** One group of choices. Every choice is a box of the same size, with an icon
 * and its word below, or with `inside` in it. Four in a row leave longer words
 * on one line; seven line up with the types. */
function Boxes({ heading, words, chosen, inside, row = 5, onPick }: { heading: string; words: string[]; chosen: (string | null | undefined)[]; inside?: (word: string) => ReactNode; row?: 4 | 5 | 7; onPick: (word: string) => void }) {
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
