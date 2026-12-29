import type { ReactNode } from "react";
import { Drawing } from "../parts/Drawing";
import { Icon, type IconName } from "../parts/icons";

/** The lifts, each drawn as it is done. No icon set has them. */
const LIFTS: Record<string, ReactNode> = {
  squat: <><circle cx="14" cy="5" r="2.3"/><path d="M3 10h22M5.5 7v6M22.5 7v6M14 10v7M14 17l-6 .5L9.5 25M14 17l6 .5L18.5 25"/></>,
  deadlift: <><circle cx="14" cy="4.5" r="2.3"/><path d="M14 8.5V16M14 9l-4 3.5V20M14 9l4 3.5V20M14 16l-3 9M14 16l3 9M3 20h22M5.5 17v6M22.5 17v6"/></>,
  "overhead press": <><circle cx="14" cy="9" r="2.3"/><path d="M3 4h22M5.5 1.5v5M22.5 1.5v5M9 4v6l5 3.5L19 10V4M14 13.5V19M14 19l-3 7M14 19l3 7"/></>,
  "power clean": <><circle cx="14" cy="4.5" r="2.3"/><path d="M3 11h22M5.5 8v6M22.5 8v6M14 8.5V18M10 11l-1.5 4L14 9.5l5.5 5.5L18 11M14 18l-3 7M14 18l3 7"/></>,
  "bench press": <><circle cx="13" cy="6.5" r="4"/><circle cx="5.5" cy="16" r="2"/><path d="M13 10.5V17M9 17h11l3.5 3V26M4 20.5h14M7 20.5V26M16 20.5V26"/></>,
  "push ups": <><circle cx="23" cy="9.5" r="2.3"/><path d="M20 12.5 4 21M19.5 13v9M2.5 24h23"/></>,
  "row machine": <><circle cx="22.5" cy="17" r="3.5"/><circle cx="9.5" cy="6" r="2.3"/><path d="M9.5 10 7.5 18M9.5 11l5 3 5-1M7.5 18l6-3.5L18 21M4 18h7M2.5 24h23"/></>,
};
const ALSO: Record<string, string> = { "push up": "push ups", "push-ups": "push ups", rowing: "row machine", bench: "bench press", squats: "squat", deadlifts: "deadlift" };

/** What moves the whole body, by a word in its name, such as "Evening walk". */
const MOVES: [RegExp, IconName][] = [[/\bwalk/, "walk"], [/\bsteps?\b/, "steps"], [/\b(run|jog)/, "urgent"], [/\b(cycl|bik)/, "cycle"], [/\bswim/, "partly"], [/\bhik/, "hike"], [/\b(yoga|stretch|tai chi)/, "yoga"]];

/** What an exercise looks like, or a barbell for one that has no drawing. */
export function ExerciseIcon({ name, size = 24 }: { name: string; size?: number }) {
  const plain = name.trim().toLowerCase();
  const lift = LIFTS[ALSO[plain] ?? plain];
  if (lift) return <Drawing size={size}>{lift}</Drawing>;
  const move = MOVES.find(([word]) => word.test(plain))?.[1];
  return <Icon name={move ?? "workout"} size={size} />;
}
