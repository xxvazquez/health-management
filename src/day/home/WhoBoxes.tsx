import { WHO, type Who } from "./home";

/** Who is meant by the next taps. Their colours are those of what they did. */
export const WhoBoxes = ({ names, who, onPick }: { names: Record<Who, string>; who: Who; onPick: (who: Who) => void }) => (
  <div className="who" role="group" aria-label="Done by">
    {WHO.map((one) => (
      <button key={one} aria-pressed={one === who} className={`c-${one}`} onClick={() => onPick(one)}>
        <span>{names[one]}</span>
      </button>
    ))}
  </div>
);
