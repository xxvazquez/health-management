import { Facts, type Fact } from "../parts/Facts";
import { clockOf, wholeDay } from "../time";
import { SECTIONS, type Section } from "./arrange";
import { coloursFrom, face, paperWordsOf, shorter, typesOf, wordsOf, type Stool } from "./stool";
import { TypeIcon } from "./stoolIcons";
import { useStoolSetup } from "./useStoolSetup";

/** What a stool holds, in the order of its sheet. */
export function useStoolFacts(): (stool: Stool) => (Fact & { section: Section })[] {
  const { options, nameOf, layout } = useStoolSetup();
  const say = (section: Section, word: string) => {
    if (section === "note") return word;
    if (section === "time") return `${word} min`;
    return section === "pellets" || section === "pieces" ? shorter(word) : nameOf(section, word);
  };
  return (stool) => {
    const held = wordsOf(stool, paperWordsOf(options));
    return layout.order.filter((section) => held[section].length > 0).map((section) => ({ section, name: SECTIONS[section], value: held[section].map((word) => say(section, word)).join(", ") }));
  };
}

/** A saved stool to read: only what it holds. */
export function StoolRead({ stool }: { stool: Stool }) {
  const { options, preferences } = useStoolSetup();
  const factsOf = useStoolFacts();
  const { swatch } = coloursFrom(options, preferences);
  const [colour] = wordsOf(stool, paperWordsOf(options)).colour;
  const facts = factsOf(stool).map(({ section, name, value }) => ({
    name,
    long: section === "note",
    value: (
      <>
        {section === "colour" && swatch(colour) && <i className="dot" style={{ background: swatch(colour) }} />}
        {value}
      </>
    ),
  }));
  const type = (
    <>
      <TypeIcon type={face(stool)} size={20} />
      {typesOf(stool)}
    </>
  );
  return <Facts facts={[{ name: "Type", value: type }, { name: "Day", value: wholeDay(stool.date) }, { name: "Time", value: clockOf(stool.logged_at) }, ...facts]} />;
}
