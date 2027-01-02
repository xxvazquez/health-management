import type { ReactNode } from "react";
import { some } from "../../../supabase/functions/_shared/records";
import { Amounts, Columns, named, Reading } from "../parts/Charts";
import { Section } from "../parts/Section";
import { pastDays } from "../time";

/** How many days something takes: what is usual, the longest with its dates, and how many times each number of days came. Without a usual `value` the longest comes first. `children` is said below it. */
export function HowLong({ heading, keep, value, names, numbers, longest, today, children }: { heading: string; keep?: string; value?: string; names: string[]; numbers: number[]; longest: { n: number; from: string; to: string }; today: string; children?: ReactNode }) {
  const had = names.filter((_, i) => numbers[i] > 0);
  // A group such as "3–6" can hold different numbers.
  const often = had.length === 1 && /^\d+$/.test(had[0]) ? "always" : "usually";
  return (
    <Section heading={heading} keep={keep}>
      <Amounts>
        <Reading value={value ?? some(longest.n, "day")} when={!value ? `longest, ${pastDays(longest.from, longest.to, today)}` : longest.n > 1 ? `${often}, longest ${longest.n}, ${pastDays(longest.from, longest.to, today)}` : often} />
        <Columns label={names.map((name, i) => `${name} ${name === "1" ? "day" : "days"}: ${numbers[i]} times`).join(", ")} groups={numbers.map((n) => (n ? [{ n }] : null))} names={named(names)} />
      </Amounts>
      {children}
    </Section>
  );
}
