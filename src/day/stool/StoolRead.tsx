import { Facts } from "../parts/Facts";
import { clockOf } from "../time";
import { SECTIONS, type Section } from "./arrange";
import { coloursFrom, face, PAPER, shorter, typesOf, wordsOf, type Stool } from "./stool";
import { TypeIcon } from "./stoolIcons";
import { useStoolSetup } from "./useStoolSetup";

/** A saved stool to read: only what it holds, in the order of its sheet. */
export function StoolRead({ stool }: { stool: Stool }) {
  const { options, preferences, nameOf, layout } = useStoolSetup();
  const held = wordsOf(stool, [...PAPER, ...options.filter((option) => option.kind === "paper").map((option) => String(option.label))]);
  const { swatch } = coloursFrom(options, preferences);
  const say = (section: Section, word: string) => {
    if (section === "note") return word;
    if (section === "time") return `${word} min`;
    return section === "pellets" || section === "pieces" ? shorter(word) : nameOf(section, word);
  };
  const facts = layout.order
    .filter((section) => held[section].length > 0)
    .map((section) => ({
      name: SECTIONS[section],
      long: section === "note",
      value: (
        <>
          {section === "colour" && swatch(held.colour[0]) && <i className="dot" style={{ background: swatch(held.colour[0]) }} />}
          {held[section].map((word) => say(section, word)).join(", ")}
        </>
      ),
    }));
  const type = (
    <>
      <TypeIcon type={face(stool)} size={20} />
      {typesOf(stool)}
    </>
  );
  return <Facts facts={[{ name: "Type", value: type }, { name: "Time", value: clockOf(stool.logged_at) }, ...facts]} />;
}
