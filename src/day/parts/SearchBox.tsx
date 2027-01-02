/** The field at the top of a list, which shows less of it with every letter. */
export const SearchBox = ({ label, text, onText }: { label: string; text: string; onText: (text: string) => void }) => (
  <div className="search">
    <input type="search" aria-label={label} placeholder="Search" value={text} enterKeyHint="search" autoComplete="off" onChange={(event) => onText(event.target.value)} />
  </div>
);
