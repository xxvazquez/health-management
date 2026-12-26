import { useState } from "react";
import { useData } from "@/data/DataProvider";
import { appVersion } from "@/lib/appVersion";
import { connected, signOut, type Account } from "./account";
import { AREA_NAMES, AREAS, isShown, showArea } from "./areas";
import { Help } from "./Help";
import { Word } from "./parts/Button";
import { Icon, type IconName } from "./parts/icons";
import { Letters } from "./parts/Letters";
import { Logo } from "./parts/Name";
import { NotSaved } from "./parts/NotSaved";
import { Row, Tile, When } from "./parts/Row";
import { Confirm, Sheet, Tools } from "./parts/Sheet";
import { Toggle } from "./parts/Toggle";
import { useChanges } from "./parts/useSaving";
import { SaveCopy } from "./SaveCopy";
import { WeeklyEmail, weeklyText } from "./WeeklyEmail";

const Letter = ({ email }: { email?: string }) => <Tile icon={email ? <Letters name={email.charAt(0)} /> : "person"} />;

/** Settings opens from the first letter of the email, or from a person when nobody is signed in. */
export function Initial({ email, onOpen }: { email?: string; onOpen: () => void }) {
  return (
    <button className="icon" aria-label="Settings" onClick={onOpen}>
      <Letter email={email} />
    </button>
  );
}

/** The pages inside Settings, by the name of their row. */
type Page = "Areas" | "Weekly email" | "Help";

/** What is shown on Day, in the calendar and on Trends. */
function Areas() {
  const { rows, read } = useData();
  const { failed, change } = useChanges();
  return (
    <>
      {failed && <NotSaved />}
      {AREA_NAMES.map((area) => (
        <Row
          key={area}
          picture={<Tile icon={AREAS[area].icon} />}
          name={AREAS[area].name}
          end={<Toggle says={AREAS[area].name} on={isShown(rows("user_preferences")[0], area)} onTurn={(on) => void change(async () => [showArea((await read("user_preferences"))[0], area, on)])} />}
        />
      ))}
    </>
  );
}

/** Without an account nobody is signed in and the records are sample data. */
export function Settings({ account, unsent, unanswered, onClose }: { account?: Account; unsent: number; unanswered: number; onClose: () => void }) {
  const { arrived, rows } = useData();
  const [page, setPage] = useState<Page | null>(null);
  const [leaving, setLeaving] = useState(false);
  const { version, date } = appVersion();
  const row = (name: Page, icon: IconName, note?: string) => <Row picture={<Tile icon={icon} />} name={name} note={note} end={<Icon name="next" size={16} />} onClick={() => setPage(name)} />;
  return (
    <Sheet page={page ?? undefined} title={page ?? "Settings"} icon={null} tone="app" onClose={onClose} onBack={page ? () => setPage(null) : undefined} left={page && <Tools onBack={() => setPage(null)} />}>
      {page === "Help" ? (
        <Help signedIn={account !== undefined} />
      ) : page === "Weekly email" ? (
        <WeeklyEmail />
      ) : page ? (
        <Areas />
      ) : (
        <>
          {account ? (
            <Row picture={<Letter email={account.email} />} name={account.email} end={<Word bad onClick={() => setLeaving(true)}>Sign out</Word>} />
          ) : (
            <Row picture={<Letter />} name="Demo" note="Sample data" end={connected && <Word href="/day" replace>Sign in</Word>} />
          )}
          {/* Only once the settings are here, so that none is changed unseen. */}
          {arrived && row("Areas", "day", AREA_NAMES.filter((area) => isShown(rows("user_preferences")[0], area)).map((area) => AREAS[area].name).join(", ") || "All hidden")}
          {account && arrived && row("Weekly email", "email", weeklyText(rows("user_preferences")[0]))}
          {account && <SaveCopy owner={account.id} />}
          {row("Help", "help")}
          <Row picture={<Logo />} name={version} end={date && <When>{date}</When>} />
        </>
      )}
      {leaving && (
        <Confirm
          question="Sign out?"
          note={unanswered ? "Some changes need your answer. They stay on this phone until you sign in again." : unsent ? "Some changes aren’t sent yet. They stay on this phone and are sent when you sign in again." : "Your records are saved in your account and leave this phone."}
          action="Sign out"
          onYes={() => void signOut(account!.id)}
          onNo={() => setLeaving(false)}
        />
      )}
    </Sheet>
  );
}
