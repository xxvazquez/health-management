import { WHO, type Who } from "./home";

/** Who is meant by the next taps. Each tap goes on to the next: one, the other, both. */
export const WhoBox = ({ names, initials, who, onPick }: { names: Record<Who, string>; initials: Record<Who, string>; who: Who; onPick: (who: Who) => void }) => (
  <button className="who" aria-label={`Done by ${names[who]}`} onClick={() => onPick(WHO[(WHO.indexOf(who) + 1) % WHO.length])}>
    <span>{initials[who]}</span>
  </button>
);
