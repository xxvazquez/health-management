import type { Change } from "@/data/store";
import type { Row } from "@/data/tables";

/** What is asked every time, each from 1, which is low, to 5. */
export const FEELINGS = [
  { id: "mood", name: "Mood" },
  { id: "energy", name: "Energy" },
  { id: "overwhelm", name: "Overwhelm" },
] as const;
export type Feeling = (typeof FEELINGS)[number]["id"];
/** The numbers of a question, and how dark a box is for each. */
export const SCALE = [1, 2, 3, 4, 5];

/** What was chosen on a day, or null. One without an answer is unknown, never a 1. */
export function feltOn(checkins: Row[], day: string, feeling: Feeling): number | null {
  const given = checkins.find((row) => row.date === day)?.[feeling];
  return typeof given === "number" ? given : null;
}

/** Keeps what was chosen, or that nothing is. */
export const feel = (day: string, feeling: Feeling, n: number | null): Change => ({ table: "checkins", row: { date: day, [feeling]: n } });
