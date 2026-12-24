"use client";

import { useDeferredValue, useEffect, useState } from "react";
import { Boxes } from "./Boxes";
import { Word } from "./Button";
import { Quiet } from "./Message";
import { loadLibrary, nameOf, Picture, search, type Found } from "./pictures";
import { OnBand } from "./Section";
import { Sheet, Tools, useBackCloses } from "./Sheet";

/** Two rows, which is enough for the common ones. */
const FEW = 14;
/** As many as are drawn at first, and again each time the end comes near. */
const PART = 140;

/** An icon to choose, the same wherever something can have one: a few common ones, and behind All every
 * icon there is, with a search. A tap on the chosen one takes it away. */
export function IconChoice({ tone, common, chosen, onPick }: { tone: string; common: string[]; chosen: string | null; onPick: (icon: string | null) => void }) {
  const [open, setOpen] = useState(false);
  // One from the library stands first, and stays there while others are tried.
  const [own, setOwn] = useState(chosen);
  const few = common.slice(0, FEW);
  const words = own && !few.includes(own) ? [own, ...few.slice(0, FEW - 1)] : few;
  const pick = (icon: string) => onPick(icon === chosen ? null : icon);
  return (
    <>
      <Boxes
        heading="Icon"
        words={words}
        chosen={chosen ? [chosen] : []}
        row={7}
        name={nameOf}
        inside={(key) => <Picture icon={key} name="" />}
        end={
          <OnBand>
            <Word onClick={() => setOpen(true)}>All</Word>
          </OnBand>
        }
        onPick={pick}
      />
      {open && (
        <IconLibrary
          tone={tone}
          common={common}
          chosen={chosen}
          onPick={(icon) => {
            onPick(icon);
            setOwn(icon);
            setOpen(false);
          }}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

function IconLibrary({ tone, common, chosen, onPick, onClose }: { tone: string; common: string[]; chosen: string | null; onPick: (icon: string) => void; onClose: () => void }) {
  const [all, setAll] = useState<Found[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [typed, setTyped] = useState("");
  const [shown, setShown] = useState(PART);
  const [end, setEnd] = useState<HTMLElement | null>(null);
  useBackCloses(true, () => (onClose(), true));
  useEffect(() => {
    loadLibrary().then(setAll, () => setFailed(true));
  }, []);
  useEffect(() => {
    if (!end) return;
    const near = new IntersectionObserver(([{ isIntersecting }]) => isIntersecting && setShown((now) => now + PART), { rootMargin: "600px" });
    near.observe(end);
    return () => near.disconnect();
  }, [end, shown]);
  const wanted = useDeferredValue(typed).trim();
  const found = all && wanted ? search(all, wanted) : (all ?? []);
  const some = found.slice(0, shown);
  const shapes = new Map(some.map((one) => [one.key, one]));
  const box = { chosen: chosen ? [chosen] : [], row: 7 as const, name: nameOf, onPick };
  return (
    <Sheet title="Icons" icon={null} tone={tone} steady onClose={onClose} left={<Tools onBack={onClose} />}>
      <div className="search">
        <input
          type="search"
          aria-label="Search icons"
          placeholder="Search"
          value={typed}
          enterKeyHint="search"
          autoComplete="off"
          onChange={(event) => {
            setTyped(event.target.value);
            setShown(PART);
          }}
        />
      </div>
      {!wanted && <Boxes {...box} heading="Common" words={common} inside={(key) => <Picture icon={key} name="" />} />}
      {failed && <Quiet>Couldn’t load all icons. Connect to the internet and try again.</Quiet>}
      {some.length > 0 && (
        <Boxes
          {...box}
          key={wanted ? "found" : "all"}
          heading={wanted ? "Found" : "All"}
          words={some.map(({ key }) => key)}
          inside={(key) => {
            const { Shape } = shapes.get(key)!;
            return <Shape size={24} strokeWidth={1.4} />;
          }}
        />
      )}
      {all && wanted && !found.length && <Quiet>No icon for “{wanted}”. Try another word.</Quiet>}
      {some.length < found.length && <div ref={setEnd} />}
    </Sheet>
  );
}
