"use client";

import { useMemo, type ReactNode } from "react";
import { useData } from "@/data/DataProvider";
import { isShown, type Area } from "../areas";
import { useHome } from "../home/useHome";
import { Arriving } from "../parts/Arriving";
import { Quiet } from "../parts/Message";
import { lengthOf } from "../parts/period";
import { OwnPeriod, PeriodChoice, type Chosen } from "../parts/PeriodChoice";
import { Top } from "../parts/Top";
import { useLeft } from "../parts/useLeft";
import { namesFrom, type Stool } from "../stool/stool";
import { useWorkout } from "../workout/useWorkout";
import { HomeWeeks } from "./HomeWeeks";
import { RoutinesWeeks } from "./RoutinesWeeks";
import { StoolWeeks } from "./StoolWeeks";
import { spanOfWeeks, weeksOf } from "./weeks";
import { WorkoutWeeks } from "./WorkoutWeeks";

/** The cards here: the areas of Day, and what two people do at home. */
export type Trended = Area | "home";
const CARDS: Trended[] = ["stool", "workout", "routines", "home"];

/** The whole weeks of the chosen period, up to the last one. With `only`, that card is open and all others are closed. What stands at the right of every page is inside. */
export function Trends({ today, only, onStool, children }: { today: string; only?: Trended; onStool: (stool: Stool) => void; children: ReactNode }) {
  const { rows, arrived } = useData();
  const preferences = rows("user_preferences")[0];
  const [stoolShown, workoutShown, routinesShown] = (["stool", "workout", "routines"] as const).map((area) => isShown(preferences, area));
  const stools = rows("stool_logs") as Stool[];
  const bleeding = rows("period_logs");
  const period = useMemo(() => bleeding.map(({ date }) => String(date)), [bleeding]);
  const { exercises, lifts } = useWorkout();
  const home = useHome("home");
  const routines = useHome("routines");
  // Who did what says something only of two people.
  const homeShown = home.us.partner !== undefined && home.done.length > 0;
  const weeks = weeksOf([...(stoolShown ? stools : []), ...(workoutShown ? lifts : []), ...(routinesShown ? routines.done : []), ...(homeShown ? home.done : [])].map(({ date }) => date), today);
  const [chosen, setChosen] = useLeft<Chosen>(only ? undefined : "trends period", { period: { n: 6, unit: "months" }, own: false });
  const [folded, setFolded] = useLeft<Trended[]>(only ? undefined : "trends folded", only ? CARDS.filter((card) => card !== only) : []);
  const folding = (area: Trended) => ({ folded: folded.includes(area), onFold: () => setFolded((now) => (now.includes(area) ? now.filter((one) => one !== area) : [...now, area])) });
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
          {workoutShown && <WorkoutWeeks exercises={exercises} lifts={lifts} weeks={weeks} choice={choice} folding={folding("workout")} />}
          {routinesShown && <RoutinesWeeks routines={routines} weeks={weeks} choice={choice} folding={folding("routines")} />}
          {homeShown && <HomeWeeks home={home} weeks={weeks} choice={choice} folding={folding("home")} />}
          {!homeShown && !stoolShown && !workoutShown && !routinesShown && <Quiet>Stool, Workout and Routines are hidden. Settings brings them back.</Quiet>}
        </>
      ) : (
        <Arriving />
      )}
    </>
  );
}
