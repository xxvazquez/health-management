import { Fragment, type ReactNode } from "react";

/** One thing a record holds, in words. */
export interface Fact {
  name: string;
  value: string;
}

/** What a record holds, to read: a name at the left, its value at the right. A `long` one stands below its name. */
export function Facts({ facts }: { facts: { name: string; value: ReactNode; long?: boolean }[] }) {
  return (
    <dl className="facts">
      {facts.map(({ name, value, long }) => (
        <Fragment key={name}>
          <dt className={long ? "long" : undefined}>{name}</dt>
          <dd className={long ? "long" : undefined}>{value}</dd>
        </Fragment>
      ))}
    </dl>
  );
}
