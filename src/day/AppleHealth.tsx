import { useEffect, useState } from "react";
import { deleteHealthKey, healthKeyOf, makeHealthKey, type HealthKey } from "@/lib/healthKey";
import { Word } from "./parts/Button";
import { Field, Fields } from "./parts/Fields";
import { Hint } from "./parts/Message";
import { NotSaved } from "./parts/NotSaved";
import { Row, Tile, When } from "./parts/Row";
import { Confirm } from "./parts/Sheet";
import { Switch } from "./parts/Toggle";
import { savedAt } from "./time";

/** Only an iPhone and an iPad have Apple Health. */
export const hasHealth = () => !/Android/.test(navigator.userAgent);

/** Lets the Shortcut on the phone send blood pressure from Apple Health. It can't sign in, so it has a key, which can add readings and nothing else. */
export function AppleHealth({ owner }: { owner: string }) {
  /** Undefined until the database has said whether there is one. */
  const [key, setKey] = useState<HealthKey | null>();
  const [wrong, setWrong] = useState<"loading" | "saving" | "copying" | null>(null);
  const [copied, setCopied] = useState(false);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    let gone = false;
    healthKeyOf(owner).then(
      (found) => !gone && setKey(found),
      () => !gone && setWrong("loading"),
    );
    return () => {
      gone = true;
    };
  }, [owner]);
  const turn = async (on: boolean) => {
    setLeaving(false);
    setWrong(null);
    setCopied(false);
    try {
      setKey(on ? await makeHealthKey(owner) : (await deleteHealthKey(owner), null));
    } catch {
      setWrong("saving");
    }
  };
  const copy = async () => {
    setWrong(null);
    try {
      await navigator.clipboard.writeText(key!.token);
      setCopied(true);
    } catch {
      setWrong("copying");
    }
  };
  if (wrong === "loading") return <Hint>This needs a connection. Go back and open it again.</Hint>;
  if (key === undefined) return null;
  return (
    <>
      {wrong === "saving" && <NotSaved />}
      <Fields>
        <Field label="Blood pressure from Health">
          <Switch on={key !== null} onTurn={(on) => (on ? void turn(true) : setLeaving(true))} />
        </Field>
      </Fields>
      {key && <Row picture={<Tile icon="password" />} name="Your key" note={<span role="status">{copied ? "Copied. Paste it when you add the Shortcut" : "The Shortcut asks for it once"}</span>} end={<Word onClick={() => void copy()}>Copy</Word>} />}
      {wrong === "copying" && <Hint>It wasn’t copied. Try again.</Hint>}
      {key && <Row picture={<Tile icon="clock" />} name="Last sent" end={<When>{key.last_used_at ? savedAt(key.last_used_at) : "Never"}</When>} />}
      {leaving && <Confirm question="Turn it off?" note="The Shortcut can’t send anything from then on. Your readings stay in Lauva, and turning it on again makes a new key." action="Turn off" onYes={() => void turn(false)} onNo={() => setLeaving(false)} />}
    </>
  );
}
