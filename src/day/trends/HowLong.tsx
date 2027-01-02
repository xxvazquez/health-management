import { Amounts, Columns, named, Reading } from "../parts/Charts";
import { Section } from "../parts/Section";
import { pastDays } from "../time";

/** How many days something takes: what is usual, the longest with its dates, and how many times each number of days came. */
export function HowLong({ heading, keep, value, names, numbers, longest, today }: { heading: string; keep?: string; value: string; names: string[]; numbers: number[]; longest: { n: number; from: string; to: string }; today: string }) {
  const often = numbers.filter(Boolean).length > 1 ? "usually" : "always";
  return (
    <Section heading={heading} keep={keep}>
      <Amounts>
        <Reading value={value} when={longest.n > 1 ? `${often}, longest ${longest.n}, ${pastDays(longest.from, longest.to, today)}` : often} />
        <Columns label={names.map((name, i) => `${name} ${name === "1" ? "day" : "days"}: ${numbers[i]} times`).join(", ")} groups={numbers.map((n) => (n ? [{ n }] : null))} names={named(names)} />
      </Amounts>
    </Section>
  );
}
