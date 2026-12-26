"use client";

import { useState } from "react";
import { useData } from "@/data/DataProvider";
import { AddWord, useAdding } from "../parts/AddWord";
import { EditList } from "../parts/EditList";
import { Icon, type IconName } from "../parts/icons";
import { NotSaved } from "../parts/NotSaved";
import { Confirm, Sheet, Tools, useDiscard } from "../parts/Sheet";
import { useSort } from "../parts/useSort";
import { sameWord } from "../parts/words";
import { canDelete, choicesOf, FIXED, isFixed, isList, isOwn, reordered, SECTIONS, whereIs, withName, withWord, type OwnSection, type Section } from "./arrange";
import { coloursFrom, shown, type Choice, type Stool } from "./stool";
import { WordIcon } from "./stoolIcons";
import { WordWindow } from "./WordWindow";
import { flip, useStoolSetup } from "./useStoolSetup";

const PICTURE: Record<Section, IconName> = { symptom: "symptoms", how: "look", pellets: "pellets", pieces: "pieces", size: "size", colour: "colour", paper: "paper", washed: "soap", time: "timer", note: "note" };

/** The order of the stool sheet, what is archived, and the person's own choices in it. */
export function StoolEdit({ onClose }: { onClose: () => void }) {
  const { rows } = useData();
  const { options, preferences, layout, failed, arrange, editChoices, offer } = useStoolSetup();
  const [section, setSection] = useState<Section | null>(null);
  const { adding, field, toggle, close, typed } = useAdding();
  const colours = coloursFrom(options, preferences);
  const [opened, setOpened] = useState<Choice | null>(null);
  const [deleting, setDeleting] = useState<Choice | null>(null);
  /** Where a new word already is. An archived one is brought back instead. */
  const taken = (own: OwnSection, word: string) => (choicesOf(own, options, preferences).some((choice) => !choice.on && sameWord(choice.name, word)) ? null : whereIs(own, word, options, preferences));
  /** Only a word that could still be added is worth a question. */
  const discard = useDiscard(() => typed() !== "" && section !== null && isOwn(section) && taken(section, typed()) === null);
  const leave = () =>
    discard.leave(() => {
      setSection(null);
      close();
    });

  const unused = (choice: Choice) => canDelete(choice, rows("stool_logs") as Stool[]);
  const own = section !== null && isOwn(section) ? section : null;
  const sort = useSort(own ? choicesOf(own, options, preferences).map(({ label, name }) => ({ key: label, name })) : [], (words) => own && void editChoices(own, (now) => reordered(now, words)));
  return (
    <>
      <Sheet
        title={section === null ? "Edit stool" : SECTIONS[section]}
        icon={null}
        tone="stool"
        onClose={() => discard.leave(onClose)}
        onBack={section === null ? undefined : leave}
        also={sort.back}
        left={
          section !== null && (
            <Tools onBack={leave}>
              {own && (
                <>
                  <button aria-label={`Add to ${SECTIONS[own]}`} aria-expanded={adding} onClick={() => discard.leave(toggle)}>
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
            {own && (
              <EditList
                label={SECTIONS[own]}
                items={choicesOf(own, options, preferences).map((choice) => ({
                  key: keyOf(choice),
                  name: choice.name,
                  on: choice.on,
                  icon: <WordIcon word={choice.label} />,
                  onOpen: () => setOpened(choice),
                  // One in use has its bin inside.
                  onDelete: !choice.on && unused(choice) ? () => setDeleting(choice) : undefined,
                }))}
                onArchive={(key, archived) => void editChoices(own, (now) => now.map((choice) => (keyOf(choice) === key ? { ...choice, on: !archived } : choice)))}
                onOrder={(order) => editChoices(own, (now) => [...now].sort((a, b) => order.indexOf(keyOf(a)) - order.indexOf(keyOf(b))))}
              />
            )}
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
      {discard.asking}
      {own && opened && (
        <WordWindow
          choice={opened}
          taken={(name) => whereIs(own, name, options, preferences, opened)}
          onDelete={unused(opened) ? () => (setOpened(null), setDeleting(opened)) : undefined}
          onSave={(name) => {
            void editChoices(own, (now) => withName(now, opened, name));
            setOpened(null);
          }}
          onCancel={() => setOpened(null)}
        />
      )}
      {own && deleting && (
        <Confirm
          question={`Delete “${deleting.name}”?`}
          note="No stool has it."
          action="Delete"
          onYes={() => {
            void editChoices(own, (now) => now.filter((choice) => keyOf(choice) !== keyOf(deleting)));
            setDeleting(null);
          }}
          onNo={() => setDeleting(null)}
        />
      )}
    </>
  );
}

const keyOf = (choice: Choice) => `${choice.kind} ${choice.label}`;
const said = (section: Section, word: string) => (section === "time" ? `${word} minutes` : word);
