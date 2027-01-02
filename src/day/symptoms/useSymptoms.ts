import { createContext, useContext, useMemo } from "react";
import { useData } from "@/data/DataProvider";
import { cardOf, groupsFrom, recordedByDay, symptomsFrom, type SymptomCard } from "./symptoms";

/** What each of the two cards calls what stands in its rows. */
export const CALLED = {
  symptoms: { edit: "Edit symptoms", add: "Add a symptom", one: "symptom", many: "symptoms" },
  feelings: { edit: "Edit how you feel", add: "Add a feeling", one: "feeling", many: "feelings" },
} as const satisfies Record<SymptomCard, object>;

/** The card that its rows and windows are about. */
export const WhichCard = createContext<SymptomCard>("symptoms");

/** What the person taps on one card, in its groups, and everything recorded for it. `all` has those of both cards. */
export function useSymptoms(given?: SymptomCard) {
  const { rows } = useData();
  const here = useContext(WhichCard);
  const card = given ?? here;
  const [items, categories, recorded, preferences] = [rows("symptom_items"), rows("categories"), rows("symptom_logs"), rows("user_preferences")[0]];
  return useMemo(() => {
    const other = card === "symptoms" ? "feelings" : "symptoms";
    const groups = groupsFrom(categories, preferences, card);
    const all = { symptoms: symptomsFrom(items, preferences), groups: [...groups, ...groupsFrom(categories, preferences, other)] };
    const symptoms = all.symptoms.filter(({ group }) => cardOf(preferences, group) === card);
    const mine = new Set(symptoms.map(({ id }) => id));
    const logs = recorded.filter((log) => mine.has(String(log.item_id)));
    return { card, other, symptoms, groups, all, logs, byDay: recordedByDay(logs) } as const;
  }, [items, categories, recorded, preferences, card]);
}
