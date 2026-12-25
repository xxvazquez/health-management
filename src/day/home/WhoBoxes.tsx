import { Slim } from "../parts/Slim";
import { Animals } from "./Animals";
import { WHO, type Who } from "./home";

/** Who is meant by the next taps. Their colours are those of what they did. */
export const WhoBoxes = ({ names, looks, who, onPick }: { names: Record<Who, string>; looks: Record<Who, Who>; who: Who; onPick: (who: Who) => void }) => <Slim label="Done by" words={WHO} chosen={who} name={(one) => names[one]} icon={(one) => <Animals who={looks[one]} size={20} />} tone={(one) => `c-${looks[one]}`} onPick={onPick} />;
