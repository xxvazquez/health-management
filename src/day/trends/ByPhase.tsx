import type { ReactNode } from "react";
import { Footnote } from "../parts/Charts";
import { Section } from "../parts/Section";
import { Shares } from "../parts/Shares";
import { ALL_CYCLES, LEAST_DAYS, PHASES_NOTE } from "./marked";
import { PHASES, type Phase } from "./stools";

/** A bar for each phase of the cycle. One with fewer than `LEAST_DAYS` days says only that they are too few. `keep` remembers whether the section is closed, and the children stand above the bars. */
export function ByPhase({ end = ALL_CYCLES, keep, daysOf, bar, children }: { end?: string; keep?: string; daysOf: (phase: Phase, i: number) => number; bar: (name: string, phase: Phase, i: number) => ReactNode; children?: ReactNode }) {
  return (
    <Section heading="With your cycle" keep={keep} end={<small>{end}</small>}>
      {children}
      {PHASES.map(({ phase, name }, i) => (daysOf(phase, i) < LEAST_DAYS ? <Shares key={phase} name={name} end="too few" says="Too few to say" slices={[]} /> : bar(name, phase, i)))}
      <Footnote>{PHASES_NOTE}</Footnote>
    </Section>
  );
}
