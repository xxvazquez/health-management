import { useState } from "react";
import { appVersion } from "@/lib/appVersion";
import { signOut } from "./account";
import { Facts } from "./parts/Facts";
import { Logo, Name } from "./parts/Name";
import { Confirm, Sheet, useBackCloses } from "./parts/Sheet";

/** The letter Settings opens from. */
export function Initial({ email, onOpen }: { email?: string; onOpen: () => void }) {
  return (
    <button className="icon" aria-label="Settings" onClick={onOpen}>
      <i className="initial">{(email ?? "Lauva").charAt(0).toUpperCase()}</i>
    </button>
  );
}

/** Without an email nobody is signed in and the records are invented. */
export function Settings({ email, unsent, onClose }: { email?: string; unsent: number; onClose: () => void }) {
  const [leaving, setLeaving] = useState(false);
  const { version, date } = appVersion();
  useBackCloses(true, () => {
    setLeaving(false);
    if (!leaving) onClose();
    return !leaving;
  });
  return (
    <Sheet title="Settings" icon={null} tone="app" onClose={onClose} right={<button onClick={onClose}>Done</button>}>
      <Facts facts={[email ? { name: "Account", value: email } : { name: "Records", value: "Invented, to try Lauva" }]} />
      {email && (
        <button className="leave" onClick={() => setLeaving(true)}>
          Sign out
        </button>
      )}
      <footer className="about">
        <Logo />
        <Name />
        <small>
          {version}
          <br />
          {date}
        </small>
      </footer>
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
