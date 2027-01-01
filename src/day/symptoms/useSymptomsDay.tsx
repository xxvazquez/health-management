import { useMemo, useState } from "react";
import { useData } from "@/data/DataProvider";
import type { Things } from "../Calendar";
import { useFolding } from "../parts/Card";
import type { Chosen, OnDay } from "../parts/onDay";
import { unsavedIn } from "../parts/unsaved";
import { SymptomIcon } from "./SymptomIcon";
import { SymptomsCard } from "./SymptomsCard";
import { SymptomsEdit } from "./SymptomsEdit";
import { useSymptoms } from "./useSymptoms";

/** Symptoms on Diary. */
export function useSymptomsDay({ day, today, record, tools, line }: Pick<Chosen, "day" | "today" | "record" | "tools" | "line">): OnDay & { things: Things } {
  const { owner } = useData();
  const { symptoms, groups, byDay } = useSymptoms();
  // A symptom or a group that was being written when the phone closed the app opens again.
  const [editing, setEditing] = useState(() => unsavedIn(owner, "symptoms", (id) => symptoms.some((symptom) => symptom.id === id)) !== null || unsavedIn(owner, "symptom groups", (id) => groups.some((group) => group.id === id)) !== null);
  const folding = useFolding("symptoms");
  const things = useMemo((): Things => {
    const ever = new Set([...byDay.values()].flatMap((ids) => [...ids]));
    const kinds = symptoms.filter(({ id }) => ever.has(id));
    return {
      tone: "symptoms",
      kinds: kinds.map(({ id, name }) => ({ id, name, icon: (size) => <SymptomIcon name={name} size={size} /> })),
      byDay: new Map([...byDay].map(([date, ids]) => [date, kinds.filter(({ id }) => ids.has(id)).map(({ id, name }) => ({ id, says: name }))])),
    };
  }, [symptoms, byDay]);
  return {
    things,
    card: <SymptomsCard day={day} today={today} record={record} tools={tools} line={line} onEdit={() => setEditing(true)} folding={folding} />,
    sheets: editing && <SymptomsEdit today={today} onClose={() => setEditing(false)} />,
  };
}
