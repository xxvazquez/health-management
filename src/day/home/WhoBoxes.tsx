import { Slim } from "../parts/Slim";
import { WHO, type Who } from "./home";

/** Who is meant by the next taps. Their colours are those of what they did. */
export const WhoBoxes = ({ names, who, onPick }: { names: Record<Who, string>; who: Who; onPick: (who: Who) => void }) => <Slim label="Done by" words={WHO} chosen={who} name={(one) => names[one]} tone={(one) => `c-${one}`} onPick={onPick} />;
