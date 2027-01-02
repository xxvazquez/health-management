import { useEffect, useRef, useState, type ReactNode } from "react";
import { useData } from "@/data/DataProvider";
import type { Row as Stored } from "@/data/tables";
import { forgetDeviceLock, isOwner } from "@/lib/deviceLock";
import { signIn, type Account } from "../account";
import { Word } from "../parts/Button";
import { Field, Fields } from "../parts/Fields";
import { prefsOf, savePrefs } from "../parts/preferences";
import { Row, Tile } from "../parts/Row";
import { Sheet } from "../parts/Sheet";
import { useChanges } from "../parts/useSaving";

/** So long the app can be out of sight before the journal is locked again. */
const AWAY_MS = 60_000;

export const isLockOn = (preferences: Stored | undefined) => prefsOf(preferences).journalLock === true;

export interface Lock {
  /** Whether the person wants the journal to be locked. */
  on: boolean;
  /** Whether nothing of it may be seen now. */
  locked: boolean;
  /** Does what shows something of the journal, once the phone knows who is there. */
  open: (then: () => void) => void;
  turn: (on: boolean) => void;
  failed: boolean;
  /** Asks for the password where the phone didn’t know who was there. */
  sheet: ReactNode;
}

/** The lock of the journal. It hides what was written from whoever holds the phone, and encrypts nothing. */
export function useLock(account?: Account): Lock {
  const { owner, rows, read } = useData();
  const { failed, change } = useChanges();
  const on = isLockOn(rows("user_preferences")[0]);
  const [known, setKnown] = useState(false);
  const [waiting, setWaiting] = useState<{ then: () => void } | null>(null);
  const asking = useRef(false);

  useEffect(() => {
    let since = 0;
    const seen = () => {
      if (document.visibilityState === "hidden") since = Date.now();
      else if (since && Date.now() - since > AWAY_MS) setKnown(false);
    };
    document.addEventListener("visibilitychange", seen);
    return () => document.removeEventListener("visibilitychange", seen);
  }, []);

  const enter = (then: () => void) => {
    setWaiting(null);
    setKnown(true);
    then();
  };
  const ask = async (then: () => void) => {
    if (asking.current) return;
    asking.current = true;
    const sure = await isOwner(owner);
    asking.current = false;
    if (sure) enter(then);
    else setWaiting({ then });
  };
  return {
    on,
    locked: on && !known,
    open: (then) => (on && !known ? void ask(then) : then()),
    // Whoever holds the phone could otherwise turn it off, or lock out its owner.
    turn: (next) => void ask(() => void change(async () => [savePrefs((await read("user_preferences"))[0], { journalLock: next })])),
    failed,
    sheet: waiting && (
      <PasswordSheet
        account={account}
        onAgain={() => void ask(waiting.then)}
        onOpen={() => {
          forgetDeviceLock(owner);
          enter(waiting.then);
        }}
        onClose={() => setWaiting(null)}
      />
    ),
  };
}

/** The way in that always works: the password of the account. */
function PasswordSheet({ account, onAgain, onOpen, onClose }: { account?: Account; onAgain: () => void; onOpen: () => void; onClose: () => void }) {
  const [password, setPassword] = useState("");
  const [wrong, setWrong] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const check = async () => {
    if (!account || !password || busy) return;
    setBusy(true);
    const problem = await signIn(account.email, password);
    setBusy(false);
    setWrong(problem);
    if (!problem) onOpen();
  };
  return (
    <Sheet title="Journal is locked" icon={null} tone="journal" onClose={onClose} onEnter={() => void check()} left={<Word onClick={onClose}>Cancel</Word>} right={account ? <Word disabled={!password || busy} onClick={() => void check()}>Open</Word> : null}>
      <Row picture={<Tile icon="lock" />} name="Unlock with this phone" note="Your face, finger or code" onClick={onAgain} />
      {account && (
        <Fields>
          <Field label="Or your Lauva password" wrong={wrong}>
            <input type="password" autoComplete="current-password" aria-invalid={wrong !== null} value={password} enterKeyHint="done" onChange={(event) => setPassword(event.target.value)} />
          </Field>
        </Fields>
      )}
    </Sheet>
  );
}
