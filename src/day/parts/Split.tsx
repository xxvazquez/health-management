/** How often each person did something, side by side over the whole of a box: in their full colour, and a pale one for whoever did less. One person has all of it. With `piled` they stand one below the other, each on a line, and the box grows with them. */
export const Split = ({ did, piled = false }: { did: { who: string; n: number | string; tone: string }[]; piled?: boolean }) => (
  <span className={piled ? "split piled" : "split"}>
    {did.map(({ who, n, tone }) => (
      <b key={who} className={tone}>
        {n}
      </b>
    ))}
  </span>
);
