import { useCallback, useRef, useState } from "react";
import { useData } from "@/data/DataProvider";
import type { Change } from "@/data/store";
import type { Row } from "@/data/tables";
import { layoutOf, saveLayout, type Layout } from "../parts/layout";
import { choicesOf, isFixed, isList, saveChoices, STOOL_SHEET, type ListSection, type Section } from "./arrange";
import type { Choice } from "./stool";

/** The list with this one in it, or without. */
export const flip = <T,>(list: T[] = [], item: T, there: boolean): T[] => [...list.filter((other) => other !== item), ...(there ? [item] : [])];

/** How the person has set up the stool sheet, and the ways to change it. */
export function useStoolSetup() {
  const { rows, read, save } = useData();
  const [failed, setFailed] = useState(false);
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
  const arrange = (next: (layout: Layout<Section>) => Layout<Section>) => change((_, now) => saveLayout(STOOL_SHEET, now, next(layoutOf(STOOL_SHEET, now))));
  const editChoices = (list: ListSection, next: (choices: Choice[]) => Choice[]) => change((o, p) => saveChoices(list, next(choicesOf(list, o, p)), o, p));
  /** Offers one choice of a section, or no longer. */
  const offer = (section: Section, word: string, on: boolean) => {
    if (isList(section)) return editChoices(section, (now) => now.map((choice) => (choice.label === word ? { ...choice, on } : choice)));
    if (isFixed(section)) return arrange((now) => ({ ...now, off: { ...now.off, [section]: flip(now.off[section], word, !on) } }));
    return Promise.resolve();
  };
  return { options, preferences, layout: layoutOf(STOOL_SHEET, preferences), failed, arrange, editChoices, offer };
}
