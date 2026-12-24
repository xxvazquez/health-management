"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useData } from "@/data/DataProvider";
import { Icon, TypeIcon, WordIcon, type IconName } from "./icons";
import { Confirm, Sheet, useBackCloses } from "./Sheet";
import { band, choosePellets, choosePieces, hasDetails, MINUTES, PAPER, PELLETS, PIECES, pelletsOf, piecesOf, shown, SIZES, toggle, togglePaper, toggleType, WASHED, withStored, type Choices, type Stool } from "./stool";
import { clockOf, momentOf, write } from "./time";
import { Wheels } from "./Wheels";

const NOTE_REST_MS = 700;

/** One stool: every tap is saved as it is made. `draft` is one on an earlier
 * day that has no time yet, which is saved as soon as it does. */
export function StoolSheet({ id, draft, fresh, today, choices, onClose }: { id: string; draft?: Stool; fresh: boolean; today: string; choices: Choices; onClose: () => void }) {
  const { rows, save } = useData();
  const stored = rows("stool_logs").find((row) => row.id === id) as Stool | undefined;
  const [edits, setEdits] = useState<Partial<Stool>>(draft ?? {});
  const latest = useRef(edits);
  const queue = useRef<Promise<boolean>>(Promise.resolve(true));
  const kept = useRef(Boolean(stored));
  const noteRest = useRef(0);
  const [failed, setFailed] = useState(false);
  const [later, setLater] = useState(false);
  const [timing, setTiming] = useState(Boolean(draft));
  const [asking, setAsking] = useState(false);
  const stool = { ...stored, ...edits } as Stool;
  const timed = Boolean(stool.logged_at);

  const show = (next: Partial<Stool>) => {
    latest.current = next;
    setEdits(next);
  };
  /** Saves what isn't yet. Whatever fails stays on screen for the next try. */
  const store = (): Promise<boolean> => {
    queue.current = queue.current.then(async () => {
      const now = latest.current;
      if (Object.keys(now).length === 0) return true;
      if (!kept.current && !now.logged_at) return false;
      const values = "note" in now ? { ...now, note: now.note?.trim() ? now.note : null } : now;
      try {
        await save([kept.current ? { table: "stool_logs", edit: { ...values, id } } : { table: "stool_logs", row: values }]);
        kept.current = true;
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
  const gone = !stored && !edits.id;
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
    if (!kept.current) return onClose();
    try {
      await save([{ table: "stool_logs", remove: { id } }]);
      onClose();
    } catch {
      setFailed(true);
    }
  };
  const cancel = () => (hasDetails(stool) ? setAsking(true) : void remove());
  /** A swipe or Back keeps what was saved; without a time there is nothing saved to keep. */
  const leave = () => (timed ? void done() : cancel());
  useBackCloses(true, () => {
    leave();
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
        onClose={leave}
        left={fresh && <button onClick={cancel}>Cancel</button>}
        right={
          <button onClick={() => void done()} disabled={!timed}>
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
              {clockOf(stool.logged_at) || "Add time"}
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
          {!timed && !later && <p className="hint">Set the time to save it.</p>}
          <Types chosen={stool.bristol_scores} label={(type) => `Type ${type}`} onPick={(type) => change({ bristol_scores: toggleType(stool, type) })} />
        </section>
        <Tiles heading="With it" words={withStored(choices.symptom, stool.symptoms ?? [])} chosen={stool.symptoms ?? []} onPick={(word) => change({ symptoms: toggle(stool.symptoms, word) })} />
        <Tiles
          heading="How it was"
          words={[...withStored(choices.characteristic, stool.characteristics ?? []), ...withStored(choices.floatation, [stool.floatation])]}
          chosen={[...(stool.characteristics ?? []), ...(stool.floatation ? [stool.floatation] : [])]}
          onPick={(word) =>
            choices.floatation.includes(word) || stool.floatation === word ? change({ floatation: stool.floatation === word ? null : word }) : change({ characteristics: toggle(stool.characteristics, word) })
          }
        />
        <section>
          <h3>Amount</h3>
          <Strip name="Pellets" icon="pellets" options={withStored(PELLETS, [pelletsOf(stool)])} chosen={[pelletsOf(stool)]} text={shorter} onPick={(value) => change(choosePellets(stool, value))} />
          <Strip name="Pieces" icon="pieces" options={withStored(PIECES, [piecesOf(stool)])} chosen={[piecesOf(stool)]} text={shorter} onPick={(value) => change(choosePieces(stool, value))} />
          <Strip name="Size" icon="size" options={withStored(SIZES, [stool.size])} chosen={[stool.size]} onPick={(value) => change({ size: stool.size === value ? null : value })} />
          <Strip
            name="Colour"
            icon="colour"
            options={withStored(choices.color, [stool.color])}
            chosen={[stool.color]}
            text={(value) => (choices.swatch(value) ? <i className="swatch" style={{ background: choices.swatch(value) }} /> : shown(value))}
            onPick={(value) => change({ color: stool.color === value ? null : value })}
          />
        </section>
        <section>
          <h3>After</h3>
          <Strip name="Paper" icon="roll" options={PAPER} chosen={hygiene} text={(value) => value.replace(/^(Slightly|Very) .*/, "$1")} onPick={(value) => change({ hygiene: togglePaper(stool.hygiene, value) })} />
          <Strip
            name="Washed"
            icon="water"
            options={withStored(WASHED, hygiene.filter((word) => !PAPER.includes(word)))}
            chosen={hygiene}
            text={(value) => ({ "Water and soap": "Soap", "Wet wipes": "Wipes" })[value] ?? value}
            onPick={(value) => change({ hygiene: toggle(stool.hygiene, value) })}
          />
          <Strip
            name="Minutes"
            icon="clock"
            wide
            options={withStored(MINUTES, [stool.time_on_toilet_minutes]).sort((a, b) => a - b)}
            chosen={[stool.time_on_toilet_minutes]}
            onPick={(value) => change({ time_on_toilet_minutes: stool.time_on_toilet_minutes === value ? null : value })}
          />
        </section>
        <label className="note">
          Note
          <textarea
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
        </label>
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

function Tiles({ heading, words, chosen, onPick }: { heading: string; words: string[]; chosen: string[]; onPick: (word: string) => void }) {
  return (
    <section>
      <h3>{heading}</h3>
      <div className="tiles">
        {words.map((word) => (
          <button key={word} aria-pressed={chosen.includes(word)} onClick={() => onPick(word)}>
            <span className="tile">
              <WordIcon word={word} />
            </span>
            {shown(word)}
          </button>
        ))}
      </div>
    </section>
  );
}

const shorter = (value: string) => value.replace(/^More than (\d+).*/, "$1+").replace(/ (pellets?|pieces)$/, "");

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

function Strip<T extends string | number>({ name, icon, options, chosen, text = (value) => value, wide, onPick }: { name: string; icon: IconName; options: T[]; chosen: (T | string | null | undefined)[]; text?: (value: T) => ReactNode; wide?: boolean; onPick: (value: T) => void }) {
  return (
    <div className={wide ? "strip wide" : "strip"} role="group" aria-label={name}>
      <span className={options.some((value) => chosen.includes(value)) ? "tile on" : "tile"}>
        <Icon name={icon} />
      </span>
      <span>{name}</span>
      <div>
        {options.map((value) => (
          <button key={value} aria-pressed={chosen.includes(value)} aria-label={`${name}, ${typeof value === "string" ? shown(value) : value}`} onClick={() => onPick(value)}>
            {text(value)}
          </button>
        ))}
      </div>
    </div>
  );
}
