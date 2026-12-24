"use client";

import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useData } from "@/data/DataProvider";
import type { Row } from "@/data/tables";
import { AddWord } from "../parts/AddWord";
import { EditList } from "../parts/EditList";
import { Icon, type IconName } from "../parts/icons";
import { layoutOf, setBeside, type Layout } from "../parts/layout";
import { NotSaved } from "../parts/NotSaved";
import { Confirm, Sheet, useBackCloses } from "../parts/Sheet";
import { canDelete, choicesOf, FIXED, heldBy, isFixed, isList, isOwn, isShort, isSorted, SECTIONS, sorted, STOOL_SHEET, withWord, type OwnSection, type Section } from "./arrange";
import { coloursFrom, shown, type Choice, type Stool } from "./stool";
import { WordIcon } from "./stoolIcons";
import { flip, useStoolSetup } from "./useStoolSetup";

type StoolLayout = Layout<Section>;
type Arrange = (next: (layout: StoolLayout) => StoolLayout) => Promise<void>;

const PICTURE: Record<Section, IconName> = { symptom: "with", how: "sticky", pellets: "pellets", pieces: "pieces", size: "medium", colour: "colour", paper: "paper0", washed: "water", time: "clock", note: "note" };

/** The order of the stool sheet, what it leaves out, and the person's own choices in it. */
export function StoolEdit({ onClose }: { onClose: () => void }) {
  const { rows } = useData();
  const { options, preferences, layout, failed, arrange, editChoices, offer } = useStoolSetup();
  const [section, setSection] = useState<Section | null>(null);
  const [adding, setAdding] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const colours = coloursFrom(options, preferences);
  const taken = (own: OwnSection, word: string) => {
    const other = heldBy(own, word, options, preferences);
    if (other) return SECTIONS[other];
    return withWord(own, choicesOf(own, options, preferences), word) ? null : "the list";
  };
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
              <>
                <button aria-label={`Add to ${SECTIONS[own]}`} aria-expanded={adding} onClick={toggleAdding}>
                  <Icon name="plus" />
                </button>
                <button aria-label="Sort A–Z" disabled={isSorted(choicesOf(own, options, preferences))} onClick={() => void editChoices(own, sorted)}>
                  <Icon name="sort" />
                </button>
              </>
            )}
          </span>
        )
      }
      right={<button onClick={onClose}>Done</button>}
    >
      {failed && <NotSaved />}
      {section === null ? (
        <>
          <EditList
            items={layout.order.map((key) => ({ key, name: SECTIONS[key], on: !layout.hidden.includes(key), says: `Show ${SECTIONS[key]}`, icon: <Icon name={PICTURE[key]} />, onOpen: isList(key) || isFixed(key) ? () => setSection(key) : undefined }))}
            onSwitch={(key, on) => void arrange((now) => ({ ...now, hidden: flip(now.hidden, key as Section, !on) }))}
            onOrder={(order) => arrange((now) => ({ ...now, order: order as Section[] }))}
          />
          <Beside layout={layout} short={(key) => isShort(key, count(key, options, preferences))} arrange={arrange} />
        </>
      ) : (
        <>
          {own && adding && <AddWord key={own} field={field} taken={(word) => taken(own, word)} onAdd={(word) => void editChoices(own, (now) => withWord(own, now, word) ?? now)} />}
          {own && <Choices section={own} choices={choicesOf(own, options, preferences)} stools={rows("stool_logs") as Stool[]} edit={(next) => editChoices(own, next)} />}
          {section === "colour" && (
            <EditList
              label={SECTIONS.colour}
              items={choicesOf("colour", options, preferences).map(({ label, on }) => ({ key: label, name: shown(label), on, says: `Offer ${shown(label)}`, icon: <i className="swatch" style={{ background: colours.swatch(label) }} /> }))}
              onSwitch={(label, on) => void offer("colour", label, on)}
            />
          )}
          {isFixed(section) && (
            <EditList
              label={SECTIONS[section]}
              items={FIXED[section].map((word) => ({ key: word, name: said(section, word), on: !layout.off[section]?.includes(word), says: `Offer ${said(section, word)}` }))}
              onSwitch={(word, on) => void offer(section, word, on)}
            />
          )}
        </>
      )}
    </Sheet>
  );
}

const said = (section: Section, word: string) => (section === "time" ? `${word} minutes` : word);

const count = (section: Section, options: Row[], preferences: Row | undefined) =>
  isList(section)
    ? choicesOf(section, options, preferences).filter((choice) => choice.on).length
    : isFixed(section)
      ? FIXED[section].length - (layoutOf(STOOL_SHEET, preferences).off[section]?.length ?? 0)
      : Infinity;

/** Every two sections that could share a row as they are placed now. */
function Beside({ layout, short, arrange }: { layout: StoolLayout; short: (section: Section) => boolean; arrange: Arrange }) {
  const seen = layout.order.filter((section) => !layout.hidden.includes(section));
  const pairs = seen.slice(1).flatMap((right, i): [Section, Section][] => (short(seen[i]) && short(right) ? [[seen[i], right]] : []));
  if (pairs.length === 0) return null;
  const pairOf = (key: string) => pairs.find((pair) => pair.join() === key)!;
  return (
    <section>
      <h3>Side by side</h3>
      <EditList
        label="Side by side"
        items={pairs.map(([left, right]) => {
          const name = `${SECTIONS[left]} and ${SECTIONS[right]}`;
          return { key: [left, right].join(), name, on: layout.beside.some(([a, b]) => a === left && b === right), says: `${name} side by side` };
        })}
        onSwitch={(key, on) => void arrange((now) => setBeside(now, ...pairOf(key), on))}
      />
    </section>
  );
}

function Choices({ section, choices, stools, edit }: { section: OwnSection; choices: Choice[]; stools: Stool[]; edit: (next: (choices: Choice[]) => Choice[]) => Promise<void> }) {
  const [deleting, setDeleting] = useState<Choice | null>(null);
  const keyOf = (choice: Choice) => `${choice.kind} ${choice.label}`;
  return (
    <>
      <EditList
        label={SECTIONS[section]}
        items={choices.map((choice) => {
          const name = shown(choice.label);
          const extra = canDelete(choice, stools) && (
            <button className="gone" aria-label={`Delete ${name}`} onClick={() => setDeleting(choice)}>
              <Icon name="bin" />
            </button>
          );
          return { key: keyOf(choice), name, on: choice.on, says: `Offer ${name}`, icon: <WordIcon word={choice.label} />, extra };
        })}
        onSwitch={(key, on) => void edit((now) => now.map((choice) => (keyOf(choice) === key ? { ...choice, on } : choice)))}
        onOrder={(order) => edit((now) => [...now].sort((a, b) => order.indexOf(keyOf(a)) - order.indexOf(keyOf(b))))}
      />
      {deleting && (
        <Confirm
          question={`Delete “${shown(deleting.label)}”?`}
          note="No stool has it."
          action="Delete"
          onYes={() => {
            void edit((now) => now.filter((choice) => keyOf(choice) !== keyOf(deleting)));
            setDeleting(null);
          }}
          onNo={() => setDeleting(null)}
        />
      )}
    </>
  );
}
