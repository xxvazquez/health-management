import { useEffect, useState } from "react";
import { useData } from "@/data/DataProvider";
import { useAdding } from "./useWord";

/** Whose form it is: a task of one of the lists, an exercise, an ingredient, a symptom, a feeling, something that happened now and then, a group of any of them, a blood pressure reading, a choice of the stool sheet, or a new message. */
export type Form = "home" | "routines" | "workout" | "symptoms" | "symptoms groups" | "one-offs" | "feelings" | "feelings groups" | "home groups" | "routines groups" | "supplements" | "supplements groups" | "meals" | "meals groups" | "pressure" | "stool" | "messages";

/** What was typed or chosen in a form and isn't saved yet. Without `id` it is for something new. */
interface Unsaved<Words> {
  form: Form;
  id?: string;
  /** Only what differs, so a change made elsewhere meanwhile isn't undone. */
  words: Words;
}

const keyFor = (owner: string) => `lauva-unsaved ${owner}`;

/** For signing out: the next person on this device never finds it. */
export const forgetUnsaved = (owner: string) => keep(owner, null);
export function hasUnsaved(owner: string) {
  try {
    return window.localStorage.getItem(keyFor(owner)) !== null;
  } catch {
    return false;
  }
}

/** What was left unsaved in this form. With `there`, only for something new or what still is. */
export function unsavedIn<Words>(owner: string, form: Form, there?: (id: string) => boolean): Unsaved<Words> | null {
  try {
    const kept = JSON.parse(window.localStorage.getItem(keyFor(owner)) ?? "null") as Unsaved<Words> | null;
    return kept?.form === form && (!kept.id || !there || there(kept.id)) ? kept : null;
  } catch {
    return null;
  }
}

/** Which form is open over a list: that of the thing in `opened`, or with `adding` one for something new. What was left when the app closed is open
 * from the start, with its words in `left`. `leave` closes the form and forgets them. */
export function useForm<Words, Thing>(form: Form, find: (id: string) => Thing | undefined) {
  const { owner } = useData();
  const [unsaved, setUnsaved] = useState(() => unsavedIn<Words>(owner, form, (id) => find(id) !== undefined));
  const [opened, setOpened] = useState<Thing | null>(() => (unsaved?.id && find(unsaved.id)) || null);
  const { adding, field, toggle, close } = useAdding(unsaved !== null && !unsaved.id);
  const leave = () => {
    keep(owner, null);
    setUnsaved(null);
    setOpened(null);
    close();
  };
  return { left: unsaved?.words, opened, setOpened, adding, field, toggle, leave };
}

/** Keeps what a form holds on this device with every change, because a phone may close the app at any moment. Null while nothing differs. */
export function useKeepUnsaved<Words>(form: Form, id: string | undefined, words: Words | null) {
  const { owner } = useData();
  const text = words && JSON.stringify({ form, id, words } satisfies Unsaved<Words>);
  useEffect(() => keep(owner, text), [owner, text]);
}

function keep(owner: string, text: string | null) {
  try {
    if (text) window.localStorage.setItem(keyFor(owner), text);
    else window.localStorage.removeItem(keyFor(owner));
  } catch {
    // Without storage it stays on the screen, as long as the app is open.
  }
}
