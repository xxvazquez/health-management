"use client";

import { useMemo, type ReactNode } from "react";
import { useData } from "@/data/DataProvider";
import { isShown, type Area } from "../areas";
import { useHome } from "../home/useHome";
import type { Lock } from "../journal/useLock";
import { Arriving } from "../parts/Arriving";
import { Quiet } from "../parts/Message";
import { lengthOf } from "../parts/period";
import { OwnPeriod, PeriodChoice, type Chosen } from "../parts/PeriodChoice";
import { Top } from "../parts/Top";
import { useLeft } from "../parts/useLeft";
import { namesFrom, type Stool } from "../stool/stool";
import { useMeals } from "../meals/useMeals";
import { useScales, useSymptoms } from "../symptoms/useSymptoms";
import { useWorkout } from "../workout/useWorkout";
import { HomeWeeks } from "./HomeWeeks";
import { JournalWeeks } from "./JournalWeeks";
import { MarkedWeeks } from "./MarkedWeeks";
import { MealsWeeks } from "./MealsWeeks";
import { RoutinesWeeks } from "./RoutinesWeeks";
import { StoolWeeks } from "./StoolWeeks";
import { SupplementsWeeks } from "./SupplementsWeeks";
import { spanOfWeeks, weeksOf } from "./weeks";
import { WorkoutWeeks } from "./WorkoutWeeks";

/** The cards here: the areas of Day, and what two people do at home. */
export type Trended = Area | "home";
const CARDS: Trended[] = ["stool", "symptoms", "feelings", "journal", "workout", "meals", "supplements", "routines", "home"];

/** The chosen period, up to today. With `only`, that card is open and all others are closed. The journal is closed while it is locked. What stands at the right of every page is inside. */
export function Trends({ today, only, lock, onStool, children }: { today: string; only?: Trended; lock: Lock; onStool: (stool: Stool) => void; children: ReactNode }) {
  const { rows, arrived } = useData();
  const preferences = rows("user_preferences")[0];
  const [stoolShown, symptomsShown, feelingsShown, journalShown, workoutShown, mealsShown, supplementsShown, routinesShown] = (["stool", "symptoms", "feelings", "journal", "workout", "meals", "supplements", "routines"] as const).map((area) => isShown(preferences, area));
  const stools = rows("stool_logs") as Stool[];
  const bleeding = rows("period_logs");
  const period = useMemo(() => bleeding.map(({ date }) => String(date)), [bleeding]);
  const written = rows("journal_entries");
  const { exercises, lifts } = useWorkout();
  const { logs: eaten } = useMeals();
  const symptoms = useSymptoms("symptoms");
  const feelings = useSymptoms("feelings");
  const scales = useScales();
  const home = useHome("home");
  const supplements = useHome("supplements");
  const routines = useHome("routines");
  // Who did what says something only of two people.
  const homeShown = home.us.partner !== undefined && home.done.length > 0;
  const { first } = weeksOf([...(stoolShown ? stools : []), ...(symptomsShown ? symptoms.logs : []), ...(feelingsShown ? [...feelings.logs, ...scales.flatMap(({ byDay }) => [...byDay.keys()].map((date) => ({ date })))] : []), ...(journalShown ? written : []), ...(workoutShown ? lifts : []), ...(mealsShown ? eaten : []), ...(supplementsShown ? supplements.done : []), ...(routinesShown ? routines.done : []), ...(homeShown ? home.done : [])].map(({ date }) => String(date)), today);
  // The same weeks until the first record or the day is another, so that a card calculates again only for records of its own.
  const weeks = useMemo(() => weeksOf([first], today), [first, today]);
  const [chosen, setChosen] = useLeft<Chosen>(only ? undefined : "trends period", { period: { n: 6, unit: "months" }, own: false });
  const [folded, setFolded] = useLeft<Trended[]>(only ? undefined : "trends folded", only ? CARDS.filter((card) => card !== only) : []);
  const folding = (area: Trended) => ({ folded: folded.includes(area), onFold: () => setFolded((now) => (now.includes(area) ? now.filter((one) => one !== area) : [...now, area])) });
  const journal = lock.locked
    ? {
        folded: true,
        onFold: () =>
          lock.open(() => {
            if (folded.includes("journal")) folding("journal").onFold();
          }),
      }
    : folding("journal");
  // With fewer records than that there is only everything.
  const covered = chosen.period === null || lengthOf(chosen.period, Infinity) <= weeks.count;
  const choice = { ...(covered ? chosen : { period: null, own: false }), recorded: weeks.count, onPick: setChosen };
  return (
    <>
      <Top title="Trends">
        {arrived && (
          <>
            <p>{spanOfWeeks(weeks, weeks.count - lengthOf(choice.period, weeks.count))}</p>
            <PeriodChoice {...choice} />
          </>
        )}
        {children}
      </Top>
      {arrived ? (
        <>
          <div className="covers">
            <OwnPeriod {...choice} />
          </div>
          {stoolShown && <StoolWeeks stools={stools} period={period} naming={namesFrom(preferences)} weeks={weeks} choice={choice} folding={folding("stool")} onOpen={onStool} />}
          {symptomsShown && <MarkedWeeks which="symptoms" period={period} weeks={weeks} choice={choice} folding={folding("symptoms")} />}
          {feelingsShown && <MarkedWeeks which="feelings" period={period} weeks={weeks} choice={choice} folding={folding("feelings")} />}
          {journalShown && <JournalWeeks weeks={weeks} choice={choice} folding={journal} />}
          {workoutShown && <WorkoutWeeks exercises={exercises} lifts={lifts} weeks={weeks} choice={choice} folding={folding("workout")} />}
          {mealsShown && <MealsWeeks weeks={weeks} choice={choice} folding={folding("meals")} />}
          {supplementsShown && <SupplementsWeeks supplements={supplements} weeks={weeks} choice={choice} folding={folding("supplements")} />}
          {routinesShown && <RoutinesWeeks routines={routines} weeks={weeks} choice={choice} folding={folding("routines")} />}
          {homeShown && <HomeWeeks home={home} weeks={weeks} choice={choice} folding={folding("home")} />}
          {!homeShown && !stoolShown && !symptomsShown && !feelingsShown && !journalShown && !workoutShown && !mealsShown && !supplementsShown && !routinesShown && <Quiet>Everything here is hidden. Settings brings it back.</Quiet>}
        </>
      ) : (
        <Arriving />
      )}
    </>
  );
}
