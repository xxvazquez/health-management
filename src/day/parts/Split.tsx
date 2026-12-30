/** How often each person did something, side by side over the whole of a box: in their full colour, and a pale one for whoever did less. One person has all of it. */
export const Split = ({ did }: { did: { who: string; n: number; tone: string }[] }) => (
  <span className="split">
    {did.map(({ who, n, tone }) => (
      <b key={who} className={tone}>
        {n}
      </b>
    ))}
  </span>
);
