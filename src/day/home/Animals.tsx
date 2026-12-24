import { Drawing } from "../parts/Drawing";
import type { Who } from "./home";

/** An animal for each person, facing you, with the same line as the other icons. The panda is Lucide's. */
const ANIMALS = {
  me: ["M7 8.5C4.8 7.4 3.9 5.2 4.4 2.6 6.8 2.9 8.6 4.2 9.3 6.2", "M17 8.5c2.2-1.1 3.1-3.3 2.6-5.9-2.4.3-4.2 1.6-4.9 3.6", "M9.3 6.2q2.7-1.2 5.4 0", "M7 8.5c0 3.8 1.4 5.6 1.4 9a3.6 4.3 0 0 0 7.2 0c0-3.4 1.4-5.2 1.4-9", "M12 1.8v7", "M7.3 11.4l2.7 1M16.7 11.4l-2.7 1", "M8.2 14.6l2 .7M15.8 14.6l-2 .7", "M10.9 18.8v.01M13.1 18.8v.01"],
  partner: ["M11.25 17.25h1.5L12 18z", "m15 12 2 2", "M17.902 6.599a8 8 0 0 0-.5-.5", "M2 14.5C2 19.47 6.48 22 12 22s10-2.53 10-7.5a10 10 0 0 0-1.3-4.83 4.5 4.5 0 1 0-7.05-5.5 8 8 0 0 0-3.3 0 4.5 4.5 0 1 0-7.04 5.5A10 10 0 0 0 2 14.5", "M6.099 6.599a8 8 0 0 1 .5-.5", "m9 12-2 2"],
};

/** The animal of whoever did it, or both side by side. */
export const Animals = ({ who, size }: { who: Who; size: number }) =>
  (["me", "partner"] as const)
    .filter((one) => who === "both" || who === one)
    .map((one) => (
      <Drawing key={one} size={size} side={24}>
        {ANIMALS[one].map((line) => (
          <path key={line} d={line} />
        ))}
      </Drawing>
    ));
