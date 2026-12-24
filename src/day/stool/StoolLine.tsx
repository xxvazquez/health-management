import { TypeIcon } from "../parts/icons";
import { clockOf } from "../time";
import { band, details, face, typeText, type Stool } from "./stool";

/** One stool in words, with its icon and hour. */
export function StoolLine({ stool }: { stool: Stool }) {
  return (
    <>
      <span className={`tile on t-${band(face(stool))}`}>
        <TypeIcon type={face(stool)} />
      </span>
      <span>
        {typeText(stool)}
        {details(stool) && <small>{details(stool)}</small>}
      </span>
      <span className="when">{clockOf(stool.logged_at)}</span>
    </>
  );
}
