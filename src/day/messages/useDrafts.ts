import { useEffect, useState } from "react";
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

function keep(owner: string, drafts: Drafts) {
  try {
    window.localStorage.setItem(keyFor(owner), JSON.stringify(drafts));
  } catch {
    // Without storage it stays on the screen, as long as the app is open.
  }
}

/** Every conversation keeps what was typed in it on this device, until it is sent or the conversation isn’t `there` any more. Null while that isn’t known. */
export function useDrafts(there: string[] | null) {
  const { owner } = useData();
  const [drafts, setDrafts] = useState(() => kept(owner));
  const write = (id: string, draft: Draft | null) => {
    // Read again, because another window may have written meanwhile.
    const { [id]: _, ...others } = kept(owner);
    const next = draft && (draft.text || draft.quote) ? { ...others, [id]: draft } : others;
    setDrafts(next);
    keep(owner, next);
  };
  useEffect(() => {
    if (!there) return;
    const all = Object.entries(kept(owner));
    const left = all.filter(([id]) => there.includes(id));
    if (left.length < all.length) keep(owner, Object.fromEntries(left));
  }, [owner, there]);
  return { drafts, write };
}
