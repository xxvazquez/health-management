"use client";

import { useMemo, useRef, useState } from "react";
import { useData } from "@/data/DataProvider";
import { Icon, SymptomIcon } from "./icons";
import { markedOn, strengthOf, strengthText, symptomSections, symptomsFrom, tapped, topFive, type Symptom } from "./symptoms";

const FOLDED = "lauva-day-folded-symptoms";
function foldedBefore(): string[] {
  try {
    return JSON.parse(window.localStorage.getItem(FOLDED) ?? "[]") as string[];
  } catch {
    return [];
  }
}

/** The five that come up most, and the rest behind the arrow. A tap marks a
 * symptom as 1, then 2, then 3, then takes it away. */
export function SymptomsCard({ day, today }: { day: string; today: string }) {
  const { rows, read, save } = useData();
  const [open, setOpen] = useState(false);
  const [folded, setFolded] = useState(foldedBefore);
  const [failed, setFailed] = useState<string | null>(null);
  const queue = useRef<Promise<void>>(Promise.resolve());

  const [items, categories, logs] = [rows("symptom_items"), rows("categories"), rows("symptom_logs")];
  const symptoms = useMemo(() => symptomsFrom(items, categories), [items, categories]);
  const top = useMemo(() => topFive(symptoms, logs, today), [symptoms, logs, today]);
  const marked = markedOn(day, logs);

  // One after the other, each from what the one before left, so quick taps all count.
  const tap = (symptom: Symptom) => {
    queue.current = queue.current.then(async () => {
      try {
        await save(tapped(symptom.id, day, await read("symptom_logs")));
        setFailed(null);
      } catch {
        setFailed(symptom.name);
      }
    });
  };
  const fold = (id: string) => {
    const next = folded.includes(id) ? folded.filter((other) => other !== id) : [...folded, id];
    setFolded(next);
    try {
      window.localStorage.setItem(FOLDED, JSON.stringify(next));
    } catch {
      // Then it stays folded only until the app is closed.
    }
  };

  const rest = symptoms.filter((symptom) => !top.includes(symptom.id) && (!symptom.archived || marked.has(symptom.id)));
  const tiles = (list: Symptom[]) => (
    <div className="tiles">
      {list.map((symptom) => {
        const log = marked.get(symptom.id);
        const strength = log && strengthOf(log);
        return (
          <button key={symptom.id} aria-pressed={Boolean(log)} aria-label={log ? `${symptom.name}, ${strengthText(log)}` : symptom.name} onClick={() => tap(symptom)}>
            <span className={strength ? `tile l${strength}` : "tile"}>
              <SymptomIcon name={symptom.name} />
              {strength && (
                <s aria-hidden="true">
                  {Array.from({ length: strength }, (_, i) => (
                    <i key={i} />
                  ))}
                </s>
              )}
            </span>
            {symptom.name}
          </button>
        );
      })}
    </div>
  );

  const groups = [...symptomSections(categories), { id: "", name: "Other" }]
    .map((section) => ({ ...section, list: rest.filter((symptom) => (symptom.section ?? "") === section.id) }))
    .filter((group) => group.list.length > 0);
  return (
    <section className="card c-symptoms" aria-labelledby="symptoms">
      <h2 id="symptoms">
        <Icon name="symptoms" />
        Symptoms
      </h2>
      {rest.length > 0 && (
        <button className="icon more" aria-expanded={open} aria-label={open ? "Show fewer symptoms" : "Show all symptoms"} onClick={() => setOpen(!open)}>
          <Icon name={open ? "up" : "down"} />
        </button>
      )}
      {failed && (
        <p className="failed" role="alert">
          {failed} is not saved. Tap it again.
        </p>
      )}
      {symptoms.length === 0 && <p className="none">No symptoms in your list yet.</p>}
      {symptoms.length > 0 && tiles([...top.map((id) => symptoms.find((symptom) => symptom.id === id)!), ...(open ? [] : rest.filter((symptom) => marked.has(symptom.id)))])}
      {open &&
        groups.map((group) => {
          const shut = folded.includes(group.id);
          const list = shut ? group.list.filter((symptom) => marked.has(symptom.id)) : group.list;
          return (
            <div key={group.id} className="group">
              <h3>
                <button aria-expanded={!shut} onClick={() => fold(group.id)}>
                  {group.name}
                  <Icon name={shut ? "down" : "up"} size={16} />
                </button>
              </h3>
              {list.length > 0 && tiles(list)}
            </div>
          );
        })}
    </section>
  );
}
