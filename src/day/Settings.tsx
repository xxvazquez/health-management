import { useState } from "react";
import { appVersion } from "@/lib/appVersion";
import { connected, signOut, type Account } from "./account";
import { Help } from "./Help";
import { Word } from "./parts/Button";
import { Icon } from "./parts/icons";
import { Logo } from "./parts/Name";
import { Row, Tile } from "./parts/Row";
import { Confirm, Sheet, Tools, useBackCloses } from "./parts/Sheet";
import { SaveCopy } from "./SaveCopy";

const Letter = ({ email }: { email?: string }) => <i className="initial">{email ? email.charAt(0).toUpperCase() : <Icon name="person" />}</i>;

/** Settings opens from the first letter of the email, or from a person when nobody is signed in. */
export function Initial({ email, onOpen }: { email?: string; onOpen: () => void }) {
  return (
    <button className="icon" aria-label="Settings" onClick={onOpen}>
      <Letter email={email} />
    </button>
  );
}

/** Without an account nobody is signed in and the records are sample data. */
export function Settings({ account, unsent, unanswered, onClose }: { account?: Account; unsent: number; unanswered: number; onClose: () => void }) {
  const [helping, setHelping] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const { version, date } = appVersion();
  useBackCloses(true, () => {
    if (leaving) setLeaving(false);
    else if (helping) setHelping(false);
    else onClose();
    return !leaving && !helping;
  });
  return (
    <Sheet title={helping ? "Help" : "Settings"} icon={null} tone="app" steady onClose={onClose} left={helping && <Tools onBack={() => setHelping(false)} />}>
      {helping ? (
        <Help signedIn={account !== undefined} />
      ) : (
        <>
          {account ? (
            <Row picture={<Letter email={account.email} />} name={account.email} end={<Word bad onClick={() => setLeaving(true)}>Sign out</Word>} />
          ) : (
            <Row picture={<Letter />} name="Demo" note="Sample data" end={connected && <Word href="/day" replace>Sign in</Word>} />
          )}
          {account && <SaveCopy owner={account.id} />}
          <Row picture={<Tile icon="help" />} name="Help" end={<Icon name="next" size={16} />} onClick={() => setHelping(true)} />
          <Row picture={<Logo />} name={version} note={date} />
        </>
      )}
      {leaving && (
        <Confirm
          question="Sign out?"
          note={unanswered ? "Some changes need your answer. They stay on this phone until you sign in again." : unsent ? "Some changes aren’t sent yet. They stay on this phone and are sent when you sign in again." : "Your records are saved."}
          action="Sign out"
          onYes={() => void signOut()}
          onNo={() => setLeaving(false)}
        />
      )}
    </Sheet>
  );
}
