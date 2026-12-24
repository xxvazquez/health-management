"use client";

import { DayScreen } from "./DayScreen";
import { openTrial } from "./trial";

/** Day on sample data, for anyone, signed in or not. */
export function DemoScreen() {
  return <DayScreen open={openTrial} />;
}
