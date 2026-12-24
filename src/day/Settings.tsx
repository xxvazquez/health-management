import Link from "next/link";
import { useState } from "react";
import { appVersion } from "@/lib/appVersion";
import { connected, signOut, type Account } from "./account";
import { Help } from "./Help";
import { Icon, type IconName } from "./parts/icons";
import { Logo } from "./parts/Name";
import { Row } from "./parts/Row";
import { Confirm, Sheet, useBackCloses } from "./parts/Sheet";
import { SaveCopy } from "./SaveCopy";

const Letter = ({ email }: { email?: string }) => <i className="initial">{(email ?? "Lauva").charAt(0).toUpperCase()}</i>;

/** The letter Settings opens from. */
export function Initial({ email, onOpen }: { email?: string; onOpen: () => void }) {
  return (
    <button className="icon" aria-label="Settings" onClick={onOpen}>
      <Letter email={email} />
    </button>
  );
}

const tile = (name: IconName) => (
  <span className="tile">
    <Icon name={name} />
  </span>
);

/** Without an account nobody is signed in and the records are invented. */
export function Settings({ account, unsent, onClose }: { account?: Account; unsent: number; onClose: () => void }) {
  const [helping, setHelping] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const { version, date } = appVersion();
  useBackCloses(true, () => {
    if (leaving) setLeaving(false);
    else if (helping) setHelping(false);
    else onClose();
    return !leaving && !helping;
  });
  const left = helping && (
    <span className="tools">
      <button aria-label="Back" onClick={() => setHelping(false)}>
        <Icon name="back" />
      </button>
    </span>
  );
  return (
    <Sheet title={helping ? "Help" : "Settings"} icon={null} tone="app" onClose={onClose} left={left} right={<button onClick={onClose}>Done</button>}>
      {helping ? (
        <Help signedIn={account !== undefined} />
      ) : (
        <>
          {account ? (
            <Row picture={<Letter email={account.email} />} name={account.email} />
          ) : (
            <Row picture={<Letter />} name="Demo" note="Invented records" end={connected && <Link className="do" href="/day">Sign in</Link>} />
          )}
          {account && <SaveCopy owner={account.id} />}
          <Row picture={tile("help")} name="Help" end={<Icon name="next" size={16} />} onClick={() => setHelping(true)} />
          {account && <Row picture={tile("leave")} name="Sign out" tone="bad" onClick={() => setLeaving(true)} />}
          <Row picture={<Logo />} name={version} note={date} />
        </>
      )}
      {leaving && (
        <Confirm
          question="Sign out?"
          note={unsent ? "Some changes aren’t sent yet. They stay on this phone and are sent when you sign in again." : "Your records are saved."}
          action="Sign out"
          onYes={() => void signOut()}
          onNo={() => setLeaving(false)}
        />
      )}
    </Sheet>
  );
}
