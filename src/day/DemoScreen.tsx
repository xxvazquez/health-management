"use client";

import { DayScreen } from "./DayScreen";
import type { Place } from "./parts/Places";
import { openTrial } from "./trial";

/** Lauva on sample data, for anyone, signed in or not. */
export function DemoScreen({ first }: { first?: Place }) {
  return <DayScreen open={openTrial} first={first} />;
}
