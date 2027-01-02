import { useMemo, useState, type ReactNode } from "react";
import { useData } from "@/data/DataProvider";
import type { Things } from "../Calendar";
import { useFolding } from "../parts/Card";
import { DayBox, NoBox } from "../parts/DayBox";
import type { Chosen, OnDay } from "../parts/onDay";
import { unsavedIn } from "../parts/unsaved";
import type { SymptomCard } from "./symptoms";
import { FeelingIcon, SymptomIcon } from "./SymptomIcon";
import { SymptomsCard } from "./SymptomsCard";
import { SymptomsEdit } from "./SymptomsEdit";
import { useScales, useSymptoms, WhichCard } from "./useSymptoms";

type Given = Pick<Chosen, "day" | "today" | "record" | "tools" | "line" | "log" | "onTrends">;

/** What was tapped on one of the two cards, by day. */
function useThings(which: SymptomCard): Things {
  const { symptoms, byDay } = useSymptoms(which);
  return useMemo(() => {
    const ever = new Set([...byDay.values()].flatMap((ids) => [...ids]));
    const kinds = symptoms.filter(({ id }) => ever.has(id));
    return {
      tone: which,
      kinds: kinds.map(({ id, name }) => ({ id, name, icon: (size) => <SymptomIcon name={name} size={size} /> })),
      byDay: new Map([...byDay].map(([date, ids]) => [date, kinds.filter(({ id }) => ids.has(id)).map(({ id, name }) => ({ id, says: name }))])),
    };
  }, [symptoms, byDay, which]);
}

/** One of the two cards on Diary, and its Edit. */
function useCard(which: SymptomCard, { day, today, record, tools, line, log, onTrends }: Given, week?: ReactNode): OnDay {
  const { owner } = useData();
  const { symptoms, sliders, groups } = useSymptoms(which);
  // A symptom or a group that was being written when the phone closed the app opens again.
  const [editing, setEditing] = useState(() => unsavedIn(owner, which, (id) => [...symptoms, ...sliders].some((symptom) => symptom.id === id)) !== null || unsavedIn(owner, `${which} groups`, (id) => groups.some((group) => group.id === id)) !== null);
  const folding = useFolding(which);
  const about = (what: ReactNode) => <WhichCard value={which}>{what}</WhichCard>;
  return {
    card: about(<SymptomsCard day={day} today={today} record={record} week={week} tools={tools} line={line} log={log} onEdit={() => setEditing(true)} onTrends={onTrends} folding={folding} />),
    sheets: about(editing && <SymptomsEdit today={today} onClose={() => setEditing(false)} />),
  };
}

/** Symptoms on Diary. */
export function useSymptomsDay(given: Given): OnDay & { things: Things } {
  return { things: useThings("symptoms"), ...useCard("symptoms", given) };
}

/** How you feel on Diary. Its week has the numbers of each day, and its calendar what was tapped too. */
export function useFeelingsDay({ week, onDay, ...given }: Given & Pick<Chosen, "week" | "onDay">): OnDay & { things: Things } {
  const scales = useScales();
  const tapped = useThings("feelings");
  const things = useMemo((): Things => {
    const answered = scales.filter(({ byDay }) => byDay.size > 0);
    const felt = (date: string) =>
      answered.flatMap(({ id, name, byDay }) => {
        const n = byDay.get(date);
        return n === undefined ? [] : [{ id, text: n, shade: n, says: `${name} ${n}` }];
      });
    return {
      tone: "feelings",
      kinds: [...answered.map(({ id, name }) => ({ id, name, icon: (size: number) => <FeelingIcon of={{ id, name }} size={size} /> })), ...tapped.kinds],
      byDay: new Map([...new Set([...answered.flatMap(({ byDay }) => [...byDay.keys()]), ...tapped.byDay.keys()])].map((date) => [date, [...felt(date), ...(tapped.byDay.get(date) ?? [])]])),
    };
  }, [scales, tapped]);
  /** Each has the same line on every day of the week shown, and a tap on a box goes to its day, where it can be changed. */
  const strip = week((date, shown) => {
    const on = things.byDay.get(date) ?? [];
    const lines = things.kinds.filter(({ id }) => scales.some((one) => one.id === id) && shown.some((other) => things.byDay.get(other)?.some((one) => one.id === id)));
    return lines.slice(0, lines.findLastIndex(({ id }) => on.some((one) => one.id === id)) + 1).map(({ id, icon }) => {
      const one = on.find((other) => other.id === id);
      return one ? <DayBox key={id} icon={icon?.(18)} text={one.text} shade={one.shade} says={one.says} onOpen={() => onDay(date)} /> : <NoBox key={id} />;
    });
  });
  return { things, ...useCard("feelings", given, strip) };
}
