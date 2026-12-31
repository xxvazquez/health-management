import { useState } from "react";
import { useData } from "@/data/DataProvider";

/** What was typed in a conversation and not sent, with the message it answers. */
export interface Draft {
  text: string;
  quote?: string;
}
type Drafts = Record<string, Draft | undefined>;

const keyFor = (owner: string) => `lauva-drafts ${owner}`;
function kept(owner: string): Drafts {
  try {
    return (JSON.parse(window.localStorage.getItem(keyFor(owner)) ?? "null") as Drafts | null) ?? {};
  } catch {
    return {};
  }
}

export const hasDrafts = (owner: string) => Object.keys(kept(owner)).length > 0;
/** For signing out: the next person on this device never finds them. */
export function forgetDrafts(owner: string) {
  try {
    window.localStorage.removeItem(keyFor(owner));
  } catch {
    // Without storage nothing was kept.
  }
}

/** Every conversation keeps what was typed in it on this device, until it is sent. */
export function useDrafts() {
  const { owner } = useData();
  const [drafts, setDrafts] = useState(() => kept(owner));
  const write = (id: string, draft: Draft | null) => {
    // Read again, because another window may have written meanwhile.
    const { [id]: _, ...others } = kept(owner);
    const next = draft && (draft.text || draft.quote) ? { ...others, [id]: draft } : others;
    setDrafts(next);
    try {
      window.localStorage.setItem(keyFor(owner), JSON.stringify(next));
    } catch {
      // Without storage it stays on the screen, as long as the app is open.
    }
  };
  return { drafts, write };
}
