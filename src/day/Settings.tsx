import { useState } from "react";
import { useData } from "@/data/DataProvider";
import { appVersion } from "@/lib/appVersion";
import { AppleHealth, hasHealth } from "./AppleHealth";
import { connected, hasTyped, initialOf, signOut, type Account } from "./account";
import { AREA_NAMES, AREAS, isShown, showArea } from "./areas";
import { Help } from "./Help";
import { Word } from "./parts/Button";
import { Icon, type IconName } from "./parts/icons";
import { Logo } from "./parts/Name";
import { Notifications } from "./Notifications";
import { NotSaved } from "./parts/NotSaved";
import { Row, Tile, When } from "./parts/Row";
import { Section } from "./parts/Section";
import { Confirm, Sheet, Tools } from "./parts/Sheet";
import { Toggle } from "./parts/Toggle";
import { useChanges } from "./parts/useSaving";
import { Menu } from "./parts/Menu";
import { SaveCopy } from "./SaveCopy";
import { dateThem, isDated, LIST_NAMES } from "./home/home";
import { LISTS } from "./home/useHome";
import type { Lock } from "./journal/useLock";
import { DAYS_SHOWN, daysShown, showDays } from "./daysShown";
import { WeeklyEmail, weeklyText } from "./WeeklyEmail";

const Initial = ({ account }: { account?: Account }) => <span className="tile initial">{initialOf(account)}</span>;

/** The initial at the top right, that opens Settings. While nobody is signed in, the way to sign in stands before it. */
export function OpenSettings({ account, onOpen }: { account?: Account; onOpen: () => void }) {
  return (
    <>
      {!account && connected && <Word href="/day" replace>Sign in</Word>}
      <button className="icon" aria-label="Settings" onClick={onOpen}>
        <Initial account={account} />
      </button>
    </>
  );
}

/** The pages inside Settings, by the name of their row. */
type Page = "Areas" | "Last done" | "Weekly email" | "Apple Health" | "Help";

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

/** How many days stand at the top of Stool, Feelings, Journal, Blood pressure, Workout, Meals and Supplements. */
function DaysShown() {
  const { rows, read } = useData();
  const { failed, change } = useChanges();
  const now = daysShown(rows("user_preferences")[0]);
  return (
    <>
      {failed && <NotSaved />}
      <Row
        picture={<Tile icon="calendar" />}
        name="Days shown"
        end={
          <Menu label="Days shown" shown={String(now)} onPick={(days) => void change(async () => [showDays((await read("user_preferences"))[0], Number(days))])}>
            {DAYS_SHOWN.map((days) => (
              <option key={days}>{days}</option>
            ))}
          </Menu>
        }
      />
    </>
  );
}

/** Whether the tasks of each list show when they were last done. */
function LastDone() {
  const { rows, read } = useData();
  const { failed, change } = useChanges();
  return (
    <>
      {failed && <NotSaved />}
      {LIST_NAMES.map((list) => (
        <Row key={list} picture={<Tile icon={list} />} name={LISTS[list].title} end={<Toggle says={LISTS[list].title} on={isDated(rows("user_preferences")[0], list)} onTurn={(on) => void change(async () => [dateThem((await read("user_preferences"))[0], list, on)])} />} />
      ))}
    </>
  );
}

/** Without an account nobody is signed in and the records are sample data. */
export function Settings({ account, unsent, unanswered, lock, onClose }: { account?: Account; lock: Lock; unsent: number; unanswered: number; onClose: () => void }) {
  const { arrived, rows } = useData();
  const [page, setPage] = useState<Page | null>(null);
  const [leaving, setLeaving] = useState(false);
  const { version, date } = appVersion();
  const preferences = rows("user_preferences")[0];
  const row = (name: Page, icon: IconName, note?: string) => <Row picture={<Tile icon={icon} />} name={name} note={note} end={<Icon name="next" size={16} />} onClick={() => setPage(name)} />;
  return (
    <Sheet title={page ?? "Settings"} icon={null} tone="app" onClose={onClose} onBack={page ? () => setPage(null) : undefined} left={page && <Tools onBack={() => setPage(null)} />}>
      {page === "Help" ? (
        <Help signedIn={account !== undefined} />
      ) : page === "Weekly email" ? (
        <WeeklyEmail />
      ) : page === "Apple Health" ? (
        <AppleHealth owner={account!.id} />
      ) : page === "Last done" ? (
        <LastDone />
      ) : page ? (
        <Areas />
      ) : (
        <>
          {/* Only once the settings are here, so that none is changed unseen. */}
          {arrived && (
            <Section heading="What you see">
              {row("Areas", "look", AREA_NAMES.filter((area) => isShown(preferences, area)).map((area) => AREAS[area].name).join(", ") || "All hidden")}
              <DaysShown />
              {row("Last done", "clock", LIST_NAMES.filter((list) => isDated(preferences, list)).map((list) => LISTS[list].title).join(", ") || "Off")}
            </Section>
          )}
          {account && arrived && (
            <Section heading="Email and notifications">
              {row("Weekly email", "email", weeklyText(preferences))}
              <Notifications />
            </Section>
          )}
          {account && (
            <Section heading="Your records">
              {arrived && lock.failed && <NotSaved />}
              {arrived && <Row picture={<Tile icon="lock" />} name="Lock Journal" end={<Toggle says="Lock Journal" on={lock.on} onTurn={lock.turn} />} />}
              {hasHealth() && row("Apple Health", "pressure")}
              <SaveCopy owner={account.id} />
            </Section>
          )}
          {/* The last group, so that Sign out is far from Done. */}
          <Section heading="Help and account">
            {row("Help", "help")}
            {account ? (
              <Row picture={<Initial account={account} />} name={account.email} end={<Word bad onClick={() => setLeaving(true)}>Sign out</Word>} />
            ) : (
              <Row picture={<Initial />} name="Demo" note="Sample data" end={connected && <Word href="/day" replace>Sign in</Word>} />
            )}
            <Row picture={<Logo />} name="Version" end={<When>{[version, date].filter(Boolean).join(" · ")}</When>} />
          </Section>
        </>
      )}
      {leaving && (
        <Confirm
          question="Sign out?"
          note={[unanswered ? "Some changes need your answer. They stay on this phone until you sign in again." : unsent ? "Some changes aren’t sent yet. They stay on this phone and are sent when you sign in again." : "Your records are saved in your account and leave this phone.", hasTyped(account!.id) && "What you typed and didn’t send or save is lost."].filter(Boolean).join(" ")}
          action="Sign out"
          onYes={() => void signOut(account!.id)}
          onNo={() => setLeaving(false)}
        />
      )}
    </Sheet>
  );
}
