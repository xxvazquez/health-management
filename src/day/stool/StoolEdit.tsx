"use client";

import { useCallback, useRef, useState, type FormEvent, type RefObject } from "react";
import { flushSync } from "react-dom";
import { useData } from "@/data/DataProvider";
import type { Change } from "@/data/store";
import type { Row } from "@/data/tables";
import { useDragReorder } from "@/lib/useDragReorder";
import { canDelete, choicesOf, FITS_BESIDE, FIXED, heldBy, isFixed, isOwn, layoutFrom, saveChoices, saveLayout, SECTIONS, setBeside, withWord, type Choice, type FixedSection, type Layout, type OwnSection, type Section } from "./arrange";
import { Icon, WordIcon, type IconName } from "../parts/icons";
import { Confirm, Sheet, useBackCloses } from "../parts/Sheet";
import { shown, type Stool } from "./stool";

const PICTURE: Record<Section, IconName> = { symptom: "with", how: "sticky", pellets: "pellets", pieces: "pieces", size: "medium", colour: "colour", paper: "paper0", washed: "water", time: "clock", note: "note" };

/** The order of the stool sheet, what it leaves out, and the person's own choices in it. */
export function StoolEdit({ onClose }: { onClose: () => void }) {
  const { rows, read, save } = useData();
  const [section, setSection] = useState<Section | null>(null);
  const [adding, setAdding] = useState(false);
  const [failed, setFailed] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const [options, preferences] = [rows("stool_options"), rows("user_preferences")[0]];

  // One after the other, each from what the one before left.
  const change = useCallback(
    (make: (options: Row[], preferences: Row | undefined) => Change[]) => {
      queue.current = queue.current.then(async () => {
        try {
          const changes = make(await read("stool_options"), (await read("user_preferences"))[0]);
          if (changes.length) await save(changes);
          setFailed(false);
        } catch {
          setFailed(true);
        }
      });
      return queue.current;
    },
    [read, save],
  );
  const arrange = (next: (layout: Layout) => Layout) => change((_, now) => saveLayout(now, next(layoutFrom(now))));
  // An iPhone only brings up the keyboard for a field focused during the tap itself.
  const toggleAdding = () => {
    flushSync(() => setAdding(!adding));
    field.current?.focus();
  };
  const leave = () => {
    setSection(null);
    setAdding(false);
  };
  useBackCloses(true, () => {
    if (section === null) onClose();
    else leave();
    return section === null;
  });

  const own = section !== null && isOwn(section) ? section : null;
  return (
    <Sheet
      title={section === null ? "Edit stool" : SECTIONS[section]}
      icon={null}
      tone="stool"
      onClose={onClose}
      left={
        section !== null && (
          <span className="tools">
            <button aria-label="Back" onClick={leave}>
              <Icon name="back" />
            </button>
            {own && (
              <button aria-label={`Add to ${SECTIONS[own]}`} aria-expanded={adding} onClick={toggleAdding}>
                <Icon name="plus" />
              </button>
            )}
          </span>
        )
      }
      right={<button onClick={onClose}>Done</button>}
    >
      {failed && (
        <p className="failed" role="alert">
          Not saved. Try again.
        </p>
      )}
      {section === null ? (
        <>
          <Sections layout={layoutFrom(preferences)} arrange={arrange} onOpen={setSection} />
          <Beside layout={layoutFrom(preferences)} short={(section) => count(section, options, preferences) <= FITS_BESIDE} arrange={arrange} />
        </>
      ) : (
        <>
          {own && adding && <Add key={own} field={field} section={own} choices={choicesOf(own, options, preferences)} elsewhere={(word) => heldBy(own, word, options, preferences)} onAdd={(word) => change((o, p) => saveChoices(own, withWord(own, choicesOf(own, o, p), word) ?? choicesOf(own, o, p), o, p))} />}
          {own && <Choices section={own} choices={choicesOf(own, options, preferences)} stools={rows("stool_logs") as Stool[]} edit={(next) => change((o, p) => saveChoices(own, next(choicesOf(own, o, p)), o, p))} />}
          {isFixed(section) && <Scale section={section} off={layoutFrom(preferences).off[section] ?? []} arrange={arrange} />}
        </>
      )}
    </Sheet>
  );
}

const count = (section: Section, options: Row[], preferences: Row | undefined) =>
  isOwn(section) ? choicesOf(section, options, preferences).filter((choice) => choice.on).length : isFixed(section) ? FIXED[section].length - (layoutFrom(preferences).off[section]?.length ?? 0) : Infinity;
/** Only these have something to set besides their place. */
const opens = (section: Section) => isOwn(section) || isFixed(section);

/** Keeps the newest order on screen until it is stored, so that the storing of
 * an earlier move can't put a row back while it is being moved on. */
function useOrder(stored: string[], store: (next: string[]) => Promise<void>) {
  const [wanted, setWanted] = useState<string[] | null>(null);
  return useDragReorder(wanted ?? stored, (next) => {
    setWanted(next);
    void store(next).then(() => setWanted((now) => (now === next ? null : now)));
  });
}

function Sections({ layout, arrange, onOpen }: { layout: Layout; arrange: (next: (layout: Layout) => Layout) => Promise<void>; onOpen: (section: Section) => void }) {
  const { order, dragging, handleProps, rowRef } = useOrder(layout.order, (next) => arrange((now) => ({ ...now, order: next as Section[] })));
  return (
    <ul className="edit">
      {(order as Section[]).map((section) => {
        const on = !layout.hidden.includes(section);
        const name = SECTIONS[section];
        const label = (
          <>
            {name}
            {opens(section) && <Icon name="next" size={16} />}
          </>
        );
        return (
          <li key={section} ref={rowRef(section)} className={dragging === section ? "held" : undefined}>
            <span className="tile">
              <Icon name={PICTURE[section]} />
            </span>
            {opens(section) ? (
              <button className="name" aria-label={`Edit ${name}`} onClick={() => onOpen(section)}>
                {label}
              </button>
            ) : (
              <span className="name">{label}</span>
            )}
            <Switch on={on} label={`Show ${name}`} onChange={() => arrange((now) => ({ ...now, hidden: on ? [...now.hidden, section] : now.hidden.filter((other) => other !== section) }))} />
            <button className="grip" aria-label={`Move ${name}`} {...handleProps(section)}>
              <Icon name="grip" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function Choices({ section, choices, stools, edit }: { section: OwnSection; choices: Choice[]; stools: Stool[]; edit: (next: (choices: Choice[]) => Choice[]) => Promise<void> }) {
  const [deleting, setDeleting] = useState<Choice | null>(null);
  const key = (choice: Choice) => `${choice.kind} ${choice.label}`;
  const { order, dragging, handleProps, rowRef } = useOrder(choices.map(key), (next) => edit((now) => [...now].sort((a, b) => next.indexOf(key(a)) - next.indexOf(key(b)))));
  return (
    <>
      <ul className="edit" aria-label={SECTIONS[section]}>
        {order.map((id) => {
          const choice = choices.find((other) => key(other) === id);
          if (!choice) return null;
          const name = shown(choice.label);
          return (
            <li key={id} ref={rowRef(id)} className={dragging === id ? "held" : undefined}>
              <span className="tile">
                <WordIcon word={choice.label} />
              </span>
              <span className="name">
                {name}
                {canDelete(choice, stools) && (
                  <button className="gone" aria-label={`Delete ${name}`} onClick={() => setDeleting(choice)}>
                    Delete
                  </button>
                )}
              </span>
              <Switch on={choice.on} label={`Offer ${name}`} onChange={() => edit((now) => now.map((other) => (key(other) === id ? { ...other, on: !choice.on } : other)))} />
              <button className="grip" aria-label={`Move ${name}`} {...handleProps(id)}>
                <Icon name="grip" />
              </button>
            </li>
          );
        })}
      </ul>
      {deleting && (
        <Confirm
          question={`Delete “${shown(deleting.label)}”?`}
          note="No stool has it."
          action="Delete"
          onYes={() => {
            edit((now) => now.filter((other) => key(other) !== key(deleting)));
            setDeleting(null);
          }}
          onNo={() => setDeleting(null)}
        />
      )}
    </>
  );
}

function Scale({ section, off, arrange }: { section: FixedSection; off: string[]; arrange: (next: (layout: Layout) => Layout) => Promise<void> }) {
  return (
    <ul className="edit scale" aria-label={SECTIONS[section]}>
      {FIXED[section].map((word) => {
        const on = !off.includes(word);
        const name = section === "time" ? `${word} minutes` : word;
        return (
          <li key={word}>
            <span className="name">{name}</span>
            <Switch
              on={on}
              label={`Offer ${name}`}
              onChange={() =>
                arrange((now) => {
                  const rest = (now.off[section] ?? []).filter((other) => other !== word);
                  return { ...now, off: { ...now.off, [section]: on ? [...rest, word] : rest } };
                })
              }
            />
          </li>
        );
      })}
    </ul>
  );
}

function Add({ field, section, choices, elsewhere, onAdd }: { field: RefObject<HTMLInputElement | null>; section: OwnSection; choices: Choice[]; elsewhere: (word: string) => Section | null; onAdd: (word: string) => void }) {
  const [word, setWord] = useState("");
  const [there, setThere] = useState<string | null>(null);
  const add = (event: FormEvent) => {
    event.preventDefault();
    if (!word.trim()) return;
    const other = elsewhere(word);
    if (other) return setThere(SECTIONS[other]);
    if (!withWord(section, choices, word)) return setThere("the list");
    onAdd(word);
    setWord("");
  };
  return (
    <form className="add" onSubmit={add}>
      <input
        ref={field}
        aria-label="New choice"
        placeholder="New choice"
        value={word}
        enterKeyHint="done"
        autoComplete="off"
        onChange={(event) => {
          setWord(event.target.value);
          setThere(null);
        }}
      />
      <button disabled={!word.trim()}>Add</button>
      {there && <p role="alert">It’s already in {there}.</p>}
    </form>
  );
}

/** A switch for each neighbour this section could share its row with. */
/** Every two sections that could share a row as they are placed now. */
function Beside({ layout, short, arrange }: { layout: Layout; short: (section: Section) => boolean; arrange: (next: (layout: Layout) => Layout) => Promise<void> }) {
  const seen = layout.order.filter((section) => !layout.hidden.includes(section));
  const pairs = seen.slice(1).flatMap((right, i): [Section, Section][] => (short(seen[i]) && short(right) ? [[seen[i], right]] : []));
  return (
    <section>
      <h3>Side by side</h3>
      {pairs.map(([left, right]) => {
        const on = layout.beside.some(([a, b]) => a === left && b === right);
        const name = `${SECTIONS[left]} and ${SECTIONS[right]}`;
        return (
          <div key={name} className="setting">
            <span>{name}</span>
            <Switch on={on} label={`${name} side by side`} onChange={() => arrange((now) => setBeside(now, left, right, !on))} />
          </div>
        );
      })}
      <p className="about">Two sections can share a row when they follow each other and have up to {FITS_BESIDE} choices each.</p>
    </section>
  );
}

function Switch({ on, label, onChange }: { on: boolean; label: string; onChange: () => void }) {
  return (
    <button className="switch" role="switch" aria-checked={on} aria-label={label} onClick={onChange}>
      <i />
    </button>
  );
}
