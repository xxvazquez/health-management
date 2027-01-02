import { useCallback, useEffect, useRef, useState } from "react";
import { useData } from "@/data/DataProvider";
import type { Change } from "@/data/store";

/** Saves one after the other. Each says whether it went well, and `failed` whether the last one that ran didn't. */
export function useInTurn() {
  const [failed, setFailed] = useState(false);
  const queue = useRef<Promise<boolean>>(Promise.resolve(true));
  const inTurn = useCallback((work: () => Promise<boolean>) => {
    queue.current = queue.current.then(async () => {
      try {
        const done = await work();
        setFailed(false);
        return done;
      } catch {
        setFailed(true);
        return false;
      }
    });
    return queue.current;
  }, []);
  return { failed, inTurn };
}

/** Stores changes, each made from what the one before left. `change` says whether it went well. */
export function useChanges() {
  const { save } = useData();
  const { failed, inTurn } = useInTurn();
  const change = (make: () => Promise<Change[]>) =>
    inTurn(async () => {
      const changes = await make();
      if (changes.length) await save(changes);
      return true;
    });
  return { failed, change };
}

/** What the sheet of one record does: it stores it, or deletes it after asking, and closes with `leave` once that went well, or when the record is `gone` because it was deleted elsewhere. */
export function useSheetChanges(leave: () => void, gone: boolean) {
  const { change } = useChanges();
  const [deleting, setDeleting] = useState(false);
  useCloseWhenGone(gone, () => {
    setDeleting(false);
    leave();
  });
  const save = async (make: () => Promise<Change[]>) => {
    const done = await change(make);
    if (done) leave();
    return done;
  };
  const remove = async (make: () => Promise<Change[]>) => {
    setDeleting(false);
    await save(make);
  };
  return { save, remove, deleting, setDeleting };
}

/** Stores what is on screen when the app goes out of sight, because a phone may never bring it back. */
export function useStoreWhenHidden(store: () => Promise<unknown>) {
  const latest = useRef(store);
  useEffect(() => {
    latest.current = store;
  });
  useEffect(() => {
    const leaving = () => document.visibilityState === "hidden" && void latest.current();
    document.addEventListener("visibilitychange", leaving);
    return () => document.removeEventListener("visibilitychange", leaving);
  }, []);
}

/** How long one pauses in typing before it is saved. */
const REST_MS = 700;

/** What was changed in a record that is saved as it is made: at once with `change`, and with `type` after a short rest. It is saved too when the app or the sheet goes out of sight.
 * `save` gives back what it stored. Anything else, and whatever fails, stays on screen for the next try. */
export function useEdits<Edits extends object>(save: (now: Partial<Edits>) => Promise<Partial<Edits>>) {
  const [edits, setEdits] = useState<Partial<Edits>>({});
  const latest = useRef(edits);
  const rest = useRef(0);
  const { failed, inTurn } = useInTurn();
  const show = (next: Partial<Edits>) => {
    latest.current = next;
    setEdits(next);
  };
  const store = () => {
    window.clearTimeout(rest.current);
    return inTurn(async () => {
      const now = latest.current;
      if (Object.keys(now).length === 0) return true;
      const stored = await save(now);
      const left = Object.entries(latest.current).filter(([column, value]) => !(column in stored) || value !== stored[column as keyof Edits]);
      show(Object.fromEntries(left) as Partial<Edits>);
      return true;
    });
  };
  const change = (patch: Partial<Edits>) => {
    show({ ...latest.current, ...patch });
    void store();
  };
  const type = (patch: Partial<Edits>) => {
    show({ ...latest.current, ...patch });
    window.clearTimeout(rest.current);
    rest.current = window.setTimeout(() => void store(), REST_MS);
  };
  /** Forgets what isn’t saved, once the record is deleted. */
  const drop = () => {
    window.clearTimeout(rest.current);
    show({});
  };
  useStoreWhenHidden(store);
  const leaving = useRef(store);
  useEffect(() => {
    leaving.current = store;
  });
  useEffect(() => () => void leaving.current(), []);
  return { edits, failed, inTurn, store, change, type, drop };
}

/** Closes the sheet of a record that was deleted elsewhere while it was open here. */
export function useCloseWhenGone(gone: boolean, onClose: () => void) {
  useEffect(() => {
    if (gone) onClose();
  }, [gone, onClose]);
}
