"use client";

import { ItemBands, ItemButton, ItemMark, type ItemBand } from "@/components/log/ItemGrid";
import { ScaleButtons } from "@/components/log/ScaleButtons";
import { DurationStepper } from "@/components/ui/DurationStepper";
import type { LogCandidate } from "@/lib/logCandidates";
import type { ItemType } from "@/taxonomy/categories";
import { BAND_OPTIONS, DURATION_DEFAULT_MINUTES, INPUT_KIND, activeBandValue } from "@/taxonomy/inputKinds";

export interface TrackerGroup {
  category: string;
  items: LogCandidate[];
}

export interface TrackerListProps {
  /** Which section this is: Symptoms (`outcome`) items cycle a level, the others toggle or count doses. */
  type: ItemType;
  accent: string;
  /** In the order they show; a search narrows them before they get here. */
  groups: TrackerGroup[];
  /** How many times an item is logged for the day. */
  loggedCount: (c: LogCandidate) => number;
  /** A symptom's level as shown right now (a settling tap or the saved value). */
  symptomLevel: (itemIdentity: string) => number | null;
  /** A supplement's doses as shown right now. */
  doseCount: (itemIdentity: string) => number | null;
  /** The day's saved value for a measure (minutes). */
  measureValue: (itemIdentity: string) => number | undefined;
  isPending: (key: string) => boolean;
  onToggle: (c: LogCandidate) => void;
  onCycleSymptom: (c: LogCandidate) => void;
  onCycleDose: (c: LogCandidate) => void;
  onSetBand: (c: LogCandidate, value: number, isActive: boolean) => void;
  onSetDuration: (c: LogCandidate, totalMinutes: number) => void;
}

const isMeasure = (c: LogCandidate) => Boolean(INPUT_KIND[c.item]);

/** Symptoms, Supplements and Habits: every item under its category, always in
 * the same place, with anything logged as a rough amount (Sleep) at the end. */
export function TrackerList({
  type,
  accent,
  groups,
  loggedCount,
  symptomLevel,
  doseCount,
  measureValue,
  isPending,
  onToggle,
  onCycleSymptom,
  onCycleDose,
  onSetBand,
  onSetDuration,
}: TrackerListProps) {
  /** Each tap raises the level 1 → 2 → 3; the next one clears it. */
  function renderSymptom(c: LogCandidate) {
    const level = symptomLevel(c.itemIdentity);
    return (
      <ItemButton
        key={c.key}
        name={c.item}
        on={level != null}
        mark={<ItemMark level={level} />}
        onTap={() => onCycleSymptom(c)}
        label={level != null ? `${c.item}, level ${level} of 3 — tap to change` : `Mark ${c.item}`}
      />
    );
  }

  /** A habit is a toggle; a supplement counts doses (1 → 2 → 3 → clear). */
  function renderTick(c: LogCandidate) {
    if (c.itemType === "supplement" && c.itemIdentity !== "") {
      const doses = doseCount(c.itemIdentity);
      return (
        <ItemButton
          key={c.key}
          name={c.item}
          on={doses != null}
          mark={<ItemMark doses={doses} />}
          onTap={() => onCycleDose(c)}
          label={doses != null ? `${c.item}, taken ${doses === 1 ? "once" : `${doses} times`} — tap to change` : `Log ${c.item}`}
        />
      );
    }
    const logged = loggedCount(c) > 0;
    return <ItemButton key={c.key} name={c.item} on={logged} mark={<ItemMark doses={logged ? 1 : null} />} onTap={() => onToggle(c)} busy={isPending(c.key)} />;
  }

  /** Sleep's bands: one tap sets the amount, tapping the chosen one clears it. */
  function renderMeasure(c: LogCandidate) {
    const busy = isPending(c.key);
    if (INPUT_KIND[c.item] === "duration") {
      return (
        <DurationStepper
          totalMinutes={measureValue(c.itemIdentity) ?? DURATION_DEFAULT_MINUTES[c.item] ?? 0}
          onChange={(m) => onSetDuration(c, m)}
          accent={accent}
        />
      );
    }
    return (
      <ScaleButtons
        label={c.item}
        options={BAND_OPTIONS[c.item] ?? []}
        value={activeBandValue(c.item, measureValue(c.itemIdentity))}
        onPick={(value, isActive) => onSetBand(c, value, isActive)}
        disabled={busy}
      />
    );
  }

  const render = type === "outcome" ? renderSymptom : renderTick;
  const bands: ItemBand[] = groups
    .map((g) => ({ ...g, items: g.items.filter((c) => !isMeasure(c)) }))
    .filter((g) => g.items.length > 0)
    .map((g) => ({
      key: g.category,
      // Under Symptoms, "Digestive Symptom" only needs to say "Digestive".
      title: type === "outcome" ? g.category.replace(/ symptoms?$/i, "") : g.category,
      names: g.items.map((c) => c.item),
      content: g.items.map(render),
    }));
  for (const c of groups.flatMap((g) => g.items.filter(isMeasure))) {
    bands.push({ key: c.key, title: c.item, content: <div className="flex max-w-xl py-2 group-data-[layout=desktop]/log:py-0">{renderMeasure(c)}</div> });
  }

  if (bands.length === 0) return null;
  return <ItemBands bands={bands} />;
}
