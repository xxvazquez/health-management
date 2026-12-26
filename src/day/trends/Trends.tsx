"use client";

import { useState, type ReactNode } from "react";
import { useData } from "@/data/DataProvider";
import { AREA_NAMES, isShown, type Area } from "../areas";
import { Arriving } from "../parts/Arriving";
import { Quiet } from "../parts/Message";
import { lengthOf } from "../parts/period";
import { OwnPeriod, PeriodChoice, type Chosen } from "../parts/PeriodChoice";
import { Top } from "../parts/Top";
import type { Stool } from "../stool/stool";
import { useWorkout } from "../workout/useWorkout";
import { StoolWeeks } from "./StoolWeeks";
import { spanOf, weeksOf } from "./weeks";
import { WorkoutWeeks } from "./WorkoutWeeks";

/** The whole weeks of the chosen period, up to the last one. With `only`, that card is open and all others are closed. What stands at the right of every page is inside. */
export function Trends({ today, only, onStool, children }: { today: string; only?: Area; onStool: (stool: Stool) => void; children: ReactNode }) {
  const { rows, arrived } = useData();
  const preferences = rows("user_preferences")[0];
  const [stoolShown, workoutShown] = [isShown(preferences, "stool"), isShown(preferences, "workout")];
  const stools = rows("stool_logs") as Stool[];
  const { exercises, lifts } = useWorkout();
  const weeks = weeksOf([...(stoolShown ? stools : []), ...(workoutShown ? lifts : [])].map(({ date }) => date), today);
  const [chosen, setChosen] = useState<Chosen>({ period: { n: 6, unit: "months" }, own: false });
  const [folded, setFolded] = useState<Area[]>(only ? AREA_NAMES.filter((area) => area !== only) : []);
  const folding = (area: Area) => ({ folded: folded.includes(area), onFold: () => setFolded((now) => (now.includes(area) ? now.filter((one) => one !== area) : [...now, area])) });
  // With fewer records than that there is only everything.
  const covered = chosen.period === null || lengthOf(chosen.period, Infinity) <= weeks.count;
  const choice = { ...(covered ? chosen : { period: null, own: false }), recorded: weeks.count, onPick: setChosen };
  return (
    <>
      <Top
        title={
          <>
            Trends
            <small>{spanOf(weeks, weeks.count - lengthOf(choice.period, weeks.count))}</small>
          </>
        }
      >
        {arrived && <PeriodChoice {...choice} />}
        {children}
      </Top>
      {arrived ? (
        <>
          <OwnPeriod {...choice} />
          {stoolShown && <StoolWeeks stools={stools} weeks={weeks} choice={choice} folding={folding("stool")} onOpen={onStool} />}
          {workoutShown && <WorkoutWeeks exercises={exercises} lifts={lifts} weeks={weeks} choice={choice} folding={folding("workout")} />}
          {!AREA_NAMES.some((area) => isShown(preferences, area)) && <Quiet>Everything on Day is hidden. Settings brings it back.</Quiet>}
        </>
      ) : (
        <Arriving />
      )}
    </>
  );
}
