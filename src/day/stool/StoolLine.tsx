import { TypeIcon } from "./stoolIcons";
import { clockOf } from "../time";
import { band, details, face, typeText, type Stool } from "./stool";

/** One stool in words, with its icon and hour. `brief` leaves out everything but the type. */
export function StoolLine({ stool, brief = false }: { stool: Stool; brief?: boolean }) {
  return (
    <>
      <span className={`tile on t-${band(face(stool))}`}>
        <TypeIcon type={face(stool)} />
      </span>
      <span>
        {typeText(stool)}
        {!brief && details(stool) && <small>{details(stool)}</small>}
      </span>
      <span className="when">{clockOf(stool.logged_at)}</span>
    </>
  );
}
