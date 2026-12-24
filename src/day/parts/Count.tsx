/** How many times, inside a box. Nothing for none. */
export const Count = ({ n }: { n?: number | null }) => (n ? <b className="count">{n}×</b> : null);
