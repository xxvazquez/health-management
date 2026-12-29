import { Icon, type IconName } from "../parts/icons";

/** The lifts, by their name. */
const LIFTS: Record<string, IconName> = { squat: "squat", squats: "squat", "bench press": "bench", bench: "bench", "overhead press": "overhead", deadlift: "bar", deadlifts: "bar", "power clean": "bar", "row machine": "rowing", rowing: "rowing" };

/** What moves the whole body, by a word in its name, such as "Evening walk". */
const MOVES: [RegExp, IconName][] = [[/\bwalk/, "walk"], [/\bsteps?\b/, "steps"], [/\b(run|jog)/, "urgent"], [/\b(cycl|bik)/, "cycle"], [/\bswim/, "partly"], [/\bhik/, "hike"], [/\b(yoga|stretch|tai chi)/, "yoga"]];

/** What an exercise looks like, or a dumbbell for one that has no icon. */
export function ExerciseIcon({ name, size = 24 }: { name: string; size?: number }) {
  const plain = name.trim().toLowerCase();
  const move = MOVES.find(([word]) => word.test(plain))?.[1];
  return <Icon name={LIFTS[plain] ?? move ?? "workout"} size={size} />;
}
