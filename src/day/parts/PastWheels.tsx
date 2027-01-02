"use client";

import { useState } from "react";
import { addDays, isAfterMidnight, namedDay } from "../time";
import { Hint } from "./Message";
import { Wheels } from "./Wheels";

/** The wheels for the time of a record that is saved at once. A time still to come isn’t saved, and it says so. `momentAt` is the moment a clock time had on that `day`. */
export function PastWheels({ day, clock, momentAt, onChange }: { day: string; clock: string; momentAt: (clock: string) => string; onChange: (clock: string) => void }) {
  const [later, setLater] = useState<string | null>(null);
  return (
    <>
      <Wheels
        clock={clock}
        onChange={(next) => {
          const ahead = Date.parse(momentAt(next)) > Date.now();
          setLater(ahead ? next : null);
          if (!ahead) onChange(next);
        }}
      />
      {later && <Hint>Not saved: {isAfterMidnight(later) ? `${later} still belongs to the evening before. Add it on ${namedDay(addDays(day, -1))}.` : "that time hasn’t come yet."}</Hint>}
    </>
  );
}
