import type { ReactNode } from "react";
import type { Change } from "@/data/store";
import type { Row } from "@/data/tables";
import { Icon } from "./parts/icons";
import { prefsOf, savePrefs } from "./parts/preferences";
import { StoolIcon } from "./stool/stoolIcons";

export type Area = "stool" | "symptoms" | "feelings" | "journal" | "pressure" | "workout" | "meals" | "supplements" | "routines" | "period";

/** What Day has a card for, in the order of the screen. */
export const AREAS: Record<Area, { name: string; icon: ReactNode }> = {
  stool: { name: "Stool", icon: <StoolIcon /> },
  symptoms: { name: "Symptoms", icon: <Icon name="symptoms" /> },
  feelings: { name: "How you feel", icon: <Icon name="feelings" /> },
  journal: { name: "Journal", icon: <Icon name="journal" /> },
  pressure: { name: "Blood pressure", icon: <Icon name="pressure" /> },
  workout: { name: "Workout", icon: <Icon name="workout" /> },
  meals: { name: "Meals", icon: <Icon name="meals" /> },
  supplements: { name: "Supplements", icon: <Icon name="supplements" /> },
  routines: { name: "Routines", icon: <Icon name="routines" /> },
  period: { name: "Period", icon: <Icon name="blood" /> },
};
export const AREA_NAMES = Object.keys(AREAS) as Area[];

const hiddenIn = (preferences: Row | undefined) => (prefsOf(preferences).hiddenOnDay ?? {}) as Partial<Record<Area, boolean>>;

/** Every area is shown until the person hides it. Its records stay as they are. */
export const isShown = (preferences: Row | undefined, area: Area) => hiddenIn(preferences)[area] !== true;

export const showArea = (preferences: Row | undefined, area: Area, shown: boolean): Change => savePrefs(preferences, { hiddenOnDay: { ...hiddenIn(preferences), [area]: !shown } });
