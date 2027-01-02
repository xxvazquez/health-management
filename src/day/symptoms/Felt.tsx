import { useData } from "@/data/DataProvider";
import { NotSaved } from "../parts/NotSaved";
import type { Chosen } from "../parts/onDay";
import { Row, Tile } from "../parts/Row";
import { Section } from "../parts/Section";
import { Slider } from "../parts/Slider";
import { useChanges } from "../parts/useSaving";
import { feel, FEELINGS, feltOn, SCALE } from "./feelings";
import { FeelingIcon } from "./SymptomIcon";

/** How the day felt, each from 1, which is low, to 5. */
export function Felt({ day, record, log }: Pick<Chosen, "day" | "record" | "log">) {
  const { rows } = useData();
  const { failed, change } = useChanges();
  const checkins = rows("checkins");
  return (
    <Section {...log} keep="feelings log">
      {failed && <NotSaved />}
      {FEELINGS.map(({ id, name }) => {
        const pick = (n: number | null) => {
          const go = () => void change(async () => [feel(day, id, n)]);
          if (n === null) go();
          else record(go);
        };
        return <Row key={id} picture={<Tile icon={<FeelingIcon feeling={id} />} />} name={name} end={<Slider label={name} stops={SCALE} value={feltOn(checkins, day, id)} onPick={pick} />} />;
      })}
    </Section>
  );
}
