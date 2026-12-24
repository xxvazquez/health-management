"use client";

import { useState } from "react";
import { useData } from "@/data/DataProvider";
import { AddWord, useAdding } from "../parts/AddWord";
import { EditList } from "../parts/EditList";
import { Icon, type IconName } from "../parts/icons";
import { NotSaved } from "../parts/NotSaved";
import { Confirm, Sheet, Tools, useBackCloses } from "../parts/Sheet";
import { useSort } from "../parts/useSort";
import { canDelete, choicesOf, FIXED, heldBy, isFixed, isList, isOwn, reordered, SECTIONS, withWord, type OwnSection, type Section } from "./arrange";
import { coloursFrom, shown, type Choice, type Stool } from "./stool";
import { WordIcon } from "./stoolIcons";
import { flip, useStoolSetup } from "./useStoolSetup";

const PICTURE: Record<Section, IconName> = { symptom: "symptoms", how: "look", pellets: "pellets", pieces: "pieces", size: "size", colour: "colour", paper: "paper", washed: "soap", time: "timer", note: "note" };

/** The order of the stool sheet, what is archived, and the person's own choices in it. */
export function StoolEdit({ onClose }: { onClose: () => void }) {
  const { rows } = useData();
  const { options, preferences, layout, failed, arrange, editChoices, offer } = useStoolSetup();
  const [section, setSection] = useState<Section | null>(null);
  const { adding, field, toggle, close } = useAdding();
  const colours = coloursFrom(options, preferences);
  const taken = (own: OwnSection, word: string) => {
    const other = heldBy(own, word, options, preferences);
    if (other) return SECTIONS[other];
    return withWord(own, choicesOf(own, options, preferences), word) ? null : "the list";
  };
  const leave = () => {
    setSection(null);
    close();
  };
  useBackCloses(true, () => {
    if (section === null) onClose();
    else leave();
    return section === null;
  });

  const own = section !== null && isOwn(section) ? section : null;
  const sort = useSort(own ? choicesOf(own, options, preferences).map(({ label }) => ({ key: label, name: shown(label) })) : [], (words) => own && void editChoices(own, (now) => reordered(now, words)));
  return (
    <Sheet
      title={section === null ? "Edit stool" : SECTIONS[section]}
      icon={null}
      tone="stool"
      onClose={onClose}
      left={
        section !== null && (
          <Tools onBack={leave}>
            {own && (
              <>
                <button aria-label={`Add to ${SECTIONS[own]}`} aria-expanded={adding} onClick={toggle}>
                  <Icon name="plus" />
                </button>
                {sort.button}
              </>
            )}
          </Tools>
        )
      }
    >
      {failed && <NotSaved />}
      {section === null ? (
        <EditList
          items={layout.order.map((key) => ({ key, name: SECTIONS[key], on: !layout.hidden.includes(key), icon: <Icon name={PICTURE[key]} />, onOpen: isList(key) || isFixed(key) ? () => setSection(key) : undefined }))}
          onArchive={(key, archived) => void arrange((now) => ({ ...now, hidden: flip(now.hidden, key as Section, archived) }))}
          onOrder={(order) => arrange((now) => ({ ...now, order: order as Section[] }))}
        />
      ) : (
        <>
          {own && adding && <AddWord key={own} field={field} taken={(word) => taken(own, word)} onAdd={(word) => void editChoices(own, (now) => withWord(own, now, word) ?? now)} />}
          {sort.undo}
          {own && <Choices section={own} choices={choicesOf(own, options, preferences)} stools={rows("stool_logs") as Stool[]} edit={(next) => editChoices(own, next)} />}
          {section === "colour" && (
            <EditList
              label={SECTIONS.colour}
              items={choicesOf("colour", options, preferences).map(({ label, on }) => ({ key: label, name: shown(label), on, icon: <i className="swatch" style={{ background: colours.swatch(label) }} /> }))}
              onArchive={(label, archived) => void offer("colour", label, !archived)}
            />
          )}
          {isFixed(section) && (
            <EditList
              label={SECTIONS[section]}
              items={FIXED[section].map((word) => ({ key: word, name: said(section, word), on: !layout.off[section]?.includes(word) }))}
              onArchive={(word, archived) => void offer(section, word, !archived)}
            />
          )}
        </>
      )}
    </Sheet>
  );
}

const said = (section: Section, word: string) => (section === "time" ? `${word} minutes` : word);

function Choices({ section, choices, stools, edit }: { section: OwnSection; choices: Choice[]; stools: Stool[]; edit: (next: (choices: Choice[]) => Choice[]) => Promise<void> }) {
  const [deleting, setDeleting] = useState<Choice | null>(null);
  const keyOf = (choice: Choice) => `${choice.kind} ${choice.label}`;
  return (
    <>
      <EditList
        label={SECTIONS[section]}
        items={choices.map((choice) => {
          const name = shown(choice.label);
          return { key: keyOf(choice), name, on: choice.on, icon: <WordIcon word={choice.label} />, onDelete: canDelete(choice, stools) ? () => setDeleting(choice) : undefined };
        })}
        onArchive={(key, archived) => void edit((now) => now.map((choice) => (keyOf(choice) === key ? { ...choice, on: !archived } : choice)))}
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
