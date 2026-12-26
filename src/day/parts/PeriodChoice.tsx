"use client";

import { useState } from "react";
import { Field, Fields } from "./Fields";
import { Icon } from "./icons";
import { nearest, numbersOf, offeredIn, periodText, unitsIn, type Period, type Unit } from "./period";

/** What is chosen, and whether it is of the person's own making. */
export interface Chosen {
  period: Period;
  own: boolean;
}
interface Choice extends Chosen {
  /** How many weeks have records. Nothing longer is offered. */
  recorded: number;
  onPick: (chosen: Chosen) => void;
}

const OTHER = "Other…";

/** How far back to look: what is chosen, with the arrows of a menu, beside a title. */
export function PeriodChoice({ period, own, recorded, onPick }: Choice) {
  // The frame is only for someone who came here with the Tab key. A browser would also show it after a tap, or on coming back to the window.
  const [tabbed, setTabbed] = useState(false);
  const offered = offeredIn(recorded);
  const units = unitsIn(recorded);
  const pick = (word: string) => {
    if (word !== OTHER) return onPick({ period: offered.find((one) => periodText(one) === word) ?? null, own: false });
    const unit = units.includes("months") ? "months" : units[0];
    onPick({ period: period ?? nearest(Infinity, unit, recorded), own: true });
  };
  return (
    <label className={`lookback${tabbed ? " tabbed" : ""}`} onKeyUp={({ key, metaKey, altKey }) => key === "Tab" && !metaKey && !altKey && setTabbed(true)} onPointerDown={() => setTabbed(false)} onBlur={() => setTabbed(false)}>
      {periodText(period)}
      <Icon name="choose" size={16} />
      <select aria-label="Period" value={own ? OTHER : periodText(period)} onChange={({ target }) => pick(target.value)}>
        {offered.map((one) => (
          <option key={periodText(one)}>{periodText(one)}</option>
        ))}
        {units.length > 0 && <option>{OTHER}</option>}
      </select>
    </label>
  );
}

/** The row for a period of one's own, after Other… */
export function OwnPeriod({ period, own, recorded, onPick }: Choice) {
  if (!own || !period) return null;
  return (
    <Fields>
      <Field label="The last">
        <select aria-label="How many" value={period.n} onChange={({ target }) => onPick({ period: { ...period, n: Number(target.value) }, own })}>
          {numbersOf(period.unit, recorded).map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
        <Icon name="choose" size={16} />
        <select aria-label="Weeks, months or years" value={period.unit} onChange={({ target }) => onPick({ period: nearest(period.n, target.value as Unit, recorded), own })}>
          {unitsIn(recorded).map((unit) => (
            <option key={unit}>{unit}</option>
          ))}
        </select>
        <Icon name="choose" size={16} />
      </Field>
    </Fields>
  );
}
