import { useData } from "@/data/DataProvider";
import type { Row as Stored } from "@/data/tables";
import { AREA_NAMES, AREAS, isShown, type Area } from "./areas";
import { REMIND_AT, usFrom } from "./home/home";
import { LISTS } from "./home/useHome";
import { Field, Fields } from "./parts/Fields";
import { HourField } from "./parts/HourField";
import { Hint } from "./parts/Message";
import { NotSaved } from "./parts/NotSaved";
import { prefsOf, savePrefs } from "./parts/preferences";
import { Row, Tile } from "./parts/Row";
import { Section } from "./parts/Section";
import { Switch, Toggle } from "./parts/Toggle";
import { useChanges } from "./parts/useSaving";

/** The hour of the email on Mondays, or null while it is off, as it is at first. */
const hourOf = (preferences: Stored | undefined) => (prefsOf(preferences).weeklyEmail ?? null) as string | null;
export const weeklyText = (preferences: Stored | undefined) => {
  const at = hourOf(preferences);
  return at ? `Mondays at ${at}` : "Off";
};

/** What was turned off, so that it isn’t in the email. */
const withoutIn = (preferences: Stored | undefined) => (prefsOf(preferences).weeklyWithout ?? {}) as Record<string, boolean | undefined>;

const NOT_IN_IT: Area[] = ["pressure", "journal", "period"];

/** Whether an email comes on Mondays with the results of the week before, at what hour, and of which areas. Blood pressure and the period aren’t in it, nor anything of the journal. */
export function WeeklyEmail() {
  const { owner, rows, read } = useData();
  const { failed, change } = useChanges();
  const preferences = rows("user_preferences")[0];
  const at = hourOf(preferences);
  const without = withoutIn(preferences);
  const offered = [
    ...AREA_NAMES.filter((area) => !NOT_IN_IT.includes(area) && isShown(preferences, area)).map((area) => ({ id: area as string, ...AREAS[area] })),
    ...(usFrom(rows("partner_links"), owner).partner ? [{ id: "home", name: LISTS.home.title, icon: "home" as const }] : []),
  ];
  const count = (id: string, on: boolean) =>
    void change(async () => {
      const [now] = await read("user_preferences");
      return [savePrefs(now, { weeklyWithout: { ...withoutIn(now), [id]: !on } })];
    });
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
      {at && (
        <Section heading="What it shows">
          {offered.map(({ id, name, icon }) => (
            <Row key={id} picture={<Tile icon={icon} />} name={name} end={<Toggle says={name} on={!without[id]} onTurn={(on) => count(id, on)} />} />
          ))}
          {offered.every(({ id }) => without[id]) && <Hint>Nothing is chosen, so no email comes.</Hint>}
        </Section>
      )}
    </>
  );
}
