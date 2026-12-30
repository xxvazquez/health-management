import type { ListName, TaskWords } from "./home";

/** What was typed or chosen for a task and isn't saved yet. Without `id` the task is a new one. */
export interface Unsaved {
  list: ListName;
  id?: string;
  /** Only what differs, so a change made elsewhere meanwhile isn't undone. */
  words: Partial<TaskWords>;
}

const keyFor = (owner: string) => `lauva-unsaved-task ${owner}`;

/** Keeps it on this device, because a phone may close the app at any moment. Null takes it away. */
export function keepUnsaved(owner: string, unsaved: Unsaved | null) {
  try {
    if (unsaved) window.localStorage.setItem(keyFor(owner), JSON.stringify(unsaved));
    else window.localStorage.removeItem(keyFor(owner));
  } catch {
    // Without storage it stays on the screen, as long as the app is open.
  }
}

/** What was left unsaved in this list. With `tasks`, only for a new one or one that is still there. */
export function unsavedIn(owner: string, list: ListName, tasks?: { id: string }[]): Unsaved | null {
  try {
    const kept = JSON.parse(window.localStorage.getItem(keyFor(owner)) ?? "null") as Unsaved | null;
    return kept?.list === list && (!kept.id || !tasks || tasks.some(({ id }) => id === kept.id)) ? kept : null;
  } catch {
    return null;
  }
}
