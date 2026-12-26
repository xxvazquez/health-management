import { useData } from "@/data/DataProvider";
import type { Row } from "@/data/tables";
import { REMIND_AT } from "./home/home";
import { Field, Fields } from "./parts/Fields";
import { HourField } from "./parts/HourField";
import { NotSaved } from "./parts/NotSaved";
import { prefsOf, savePrefs } from "./parts/preferences";
import { Switch } from "./parts/Toggle";
import { useChanges } from "./parts/useSaving";

/** The hour of the email on Mondays, or null while it is off, as it is at first. */
const hourOf = (preferences: Row | undefined) => (prefsOf(preferences).weeklyEmail ?? null) as string | null;
export const weeklyText = (preferences: Row | undefined) => {
  const at = hourOf(preferences);
  return at ? `Mondays at ${at}` : "Off";
};

/** Whether an email on Mondays says that Trends has a new week, and at what hour. */
export function WeeklyEmail() {
  const { rows, read } = useData();
  const { failed, change } = useChanges();
  const at = hourOf(rows("user_preferences")[0]);
  const pick = (weeklyEmail: string | null) => void change(async () => [savePrefs((await read("user_preferences"))[0], { weeklyEmail })]);
  return (
    <>
      {failed && <NotSaved />}
      <Fields>
        <Field label="Email on Mondays">
          <Switch on={at !== null} onTurn={(on) => pick(on ? REMIND_AT : null)} />
        </Field>
        {at && <HourField at={at} onPick={pick} />}
      </Fields>
    </>
  );
}
