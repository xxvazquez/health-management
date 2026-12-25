import { useData } from "@/data/DataProvider";
import { TypeIcon } from "./stoolIcons";
import { When } from "../parts/Row";
import { clockOf } from "../time";
import { band, details, face, namesFrom, typeText, type Stool } from "./stool";

/** One stool in words, with its icon and hour. */
export function StoolLine({ stool }: { stool: Stool }) {
  const { rows } = useData();
  const held = details(stool, namesFrom(rows("user_preferences")[0]));
  return (
    <>
      <span className={`tile on t-${band(face(stool))}`}>
        <TypeIcon type={face(stool)} />
      </span>
      <span>
        {typeText(stool)}
        {held && <small>{held}</small>}
      </span>
      <When>{clockOf(stool.logged_at)}</When>
    </>
  );
}
