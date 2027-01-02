import { useData } from "@/data/DataProvider";
import { NotSaved } from "../parts/NotSaved";
import type { Chosen } from "../parts/onDay";
import { Row, Tile } from "../parts/Row";
import { Section } from "../parts/Section";
import { Slider } from "../parts/Slider";
import { useChanges } from "../parts/useSaving";
import { feel, SCALE } from "./feelings";
import { FeelingIcon } from "./SymptomIcon";
import { useScales } from "./useSymptoms";

/** How the day felt, each from 1, which is low, to 5. An archived one still shows on a day it was answered. */
export function Felt({ day, record, log }: Pick<Chosen, "day" | "record" | "log">) {
  const { read } = useData();
  const { failed, change } = useChanges();
  const scales = useScales().filter(({ on, byDay }) => on || byDay.has(day));
  return (
    <Section {...log} keep="feelings log">
      {failed && <NotSaved />}
      {scales.map((scale) => {
        const { id, name, byDay } = scale;
        const pick = (n: number | null) => {
          const go = () => void change(async () => feel(scale, day, n, await read("symptom_logs")));
          if (n === null) go();
          else record(go);
        };
        return <Row key={id} picture={<Tile icon={<FeelingIcon of={scale} />} />} name={name} end={<Slider label={name} stops={SCALE} value={byDay.get(day) ?? null} onPick={pick} />} />;
      })}
    </Section>
  );
}
