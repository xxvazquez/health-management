"use client";

import { useState, type ReactNode } from "react";
import { useData } from "@/data/DataProvider";
import { AREA_NAMES, isShown } from "../areas";
import { Arriving } from "../parts/Arriving";
import { Quiet } from "../parts/Message";
import { lengthOf } from "../parts/period";
import { OwnPeriod, PeriodChoice, type Chosen } from "../parts/PeriodChoice";
import { Top } from "../parts/Top";
import type { Stool } from "../stool/stool";
import { daysAndMonth } from "../time";
import { useWorkout } from "../workout/useWorkout";
import { StoolWeeks } from "./StoolWeeks";
import { weeksOf } from "./weeks";
import { WorkoutWeeks } from "./WorkoutWeeks";

/** The last whole week, beside the time before it. What stands at the right of every page is inside. */
export function Trends({ today, children }: { today: string; children: ReactNode }) {
  const { rows, arrived } = useData();
  const preferences = rows("user_preferences")[0];
  const [stoolShown, workoutShown] = [isShown(preferences, "stool"), isShown(preferences, "workout")];
  const stools = rows("stool_logs") as Stool[];
  const { exercises, lifts } = useWorkout();
  const weeks = weeksOf([...(stoolShown ? stools : []), ...(workoutShown ? lifts : [])].map(({ date }) => date), today);
  const [chosen, setChosen] = useState<Chosen>({ period: { n: 6, unit: "months" }, own: false });
  // With fewer records than that there is only everything.
  const covered = chosen.period === null || lengthOf(chosen.period, Infinity) <= weeks.count;
  const choice = { ...(covered ? chosen : { period: null, own: false }), recorded: weeks.count, onPick: setChosen };
  const last = weeks.count - 1;
  return (
    <>
      <Top
        title={
          <>
            Trends
            <small>{daysAndMonth(weeks.monday(last), weeks.sunday(last))}</small>
          </>
        }
      >
        {arrived && <PeriodChoice {...choice} />}
        {children}
      </Top>
      {arrived ? (
        <>
          <OwnPeriod {...choice} />
          {stoolShown && <StoolWeeks stools={stools} weeks={weeks} period={lengthOf(choice.period, weeks.count)} />}
          {workoutShown && <WorkoutWeeks exercises={exercises} lifts={lifts} weeks={weeks} choice={choice} />}
          {!AREA_NAMES.some((area) => isShown(preferences, area)) && <Quiet>Everything on Day is hidden. Settings brings it back.</Quiet>}
        </>
      ) : (
        <Arriving />
      )}
    </>
  );
}
