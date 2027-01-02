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

/** What the sheet of one record does: it stores it, or deletes it after asking, and closes with `leave` once that went well. */
export function useSheetChanges(leave: () => void) {
  const { change } = useChanges();
  const [deleting, setDeleting] = useState(false);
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

/** Closes the sheet of a record that was deleted elsewhere while it was open here. */
export function useCloseWhenGone(gone: boolean, onClose: () => void) {
  useEffect(() => {
    if (gone) onClose();
  }, [gone, onClose]);
}
