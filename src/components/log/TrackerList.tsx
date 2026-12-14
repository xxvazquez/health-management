"use client";

import type { ReactNode } from "react";
import { TapRow } from "@/components/log/TapRow";
import { CategoryBrowser, ItemList } from "@/components/log/CategoryBrowser";
import { SectionHeader } from "@/components/ui/ListSection";
import { DurationStepper } from "@/components/ui/DurationStepper";
import type { LogCandidate } from "@/lib/logCandidates";
import type { ItemType } from "@/taxonomy/categories";
import { BAND_OPTIONS, DURATION_DEFAULT_MINUTES, INPUT_KIND, activeBandValue } from "@/taxonomy/inputKinds";

export interface TrackerGroup {
  category: string;
  items: LogCandidate[];
}

export interface TrackerListProps {
  /** Which tab this is: Symptoms (`outcome`) rows cycle an intensity, the others toggle or count doses. */
  type: ItemType;
  /** The tab's name, for the category switcher's label. */
  label: string;
  accent: string;
  groups: TrackerGroup[];
  /** A search is active: every match shows in the grouped cards instead of one category at a time. */
  searching: boolean;
  /** The category open in the browser; the first one when unset or gone. */
  activeCategory: string | undefined;
  onSelectCategory: (category: string) => void;
  categoryIcon: (category: string) => ReactNode;
  /** The grouped category cards shared with Food, used for a single category or a search. */
  renderCards: (groups: TrackerGroup[], renderItem: (c: LogCandidate) => ReactNode) => ReactNode;
  /** How many times an item is logged for the day. */
  loggedCount: (c: LogCandidate) => number;
  /** A symptom's intensity as shown right now (a settling tap or the saved value). */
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

/** Symptoms, Supplements and Habits: tap rows grouped by category, plus a
 * Measures card for anything logged as a rough amount (Sleep's bands). */
export function TrackerList({
  type,
  label,
  accent,
  groups,
  searching,
  activeCategory,
  onSelectCategory,
  categoryIcon,
  renderCards,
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
  /** A "roughly how much" measure (Sleep): name on top, its bands as one
   * full-width segmented control under it. One tap sets it; tapping the
   * active band clears it. */
  function renderMeasureRow(c: LogCandidate) {
    if (INPUT_KIND[c.item] === "duration") return renderDurationRow(c);
    const bands = BAND_OPTIONS[c.item] ?? [];
    const active = activeBandValue(c.item, measureValue(c.itemIdentity));
    const busy = isPending(c.key);
    return (
      <li key={c.key} className="flex flex-col gap-2 px-3.5 py-2.5" style={{ opacity: busy ? 0.6 : 1 }}>
        <span className="text-sm" style={{ color: "var(--text-primary)" }}>
          {c.item}
        </span>
        <div className="flex rounded-control p-0.5" style={{ background: "var(--segment-track)", boxShadow: "inset 0 0 0 0.5px var(--border-hairline)" }}>
          {bands.map((o) => {
            const isActive = active === o.value;
            return (
              <button
                key={o.label}
                type="button"
                disabled={busy}
                onClick={() => onSetBand(c, o.value, isActive)}
                aria-pressed={isActive}
                className={`min-h-9 flex-1 rounded-lg px-1 text-center text-sm whitespace-nowrap tabular-nums transition-colors disabled:opacity-50 ${isActive ? "control-surface font-medium" : ""}`}
                style={{ color: isActive ? accent : "var(--text-secondary)" }}
              >
                {o.label}
              </button>
            );
          })}
        </div>
      </li>
    );
  }

  /** A measured item with an exact hours+minutes stepper, starting from a
   * sensible anchor until it's set. Nothing uses "duration" right now. */
  function renderDurationRow(c: LogCandidate) {
    const busy = isPending(c.key);
    return (
      <li key={c.key} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3.5 py-2.5" style={{ opacity: busy ? 0.6 : 1 }}>
        <span className="flex-1 text-sm" style={{ color: "var(--text-primary)" }}>
          {c.item}
        </span>
        <DurationStepper
          totalMinutes={measureValue(c.itemIdentity) ?? DURATION_DEFAULT_MINUTES[c.item] ?? 0}
          onChange={(m) => onSetDuration(c, m)}
          accent={accent}
        />
      </li>
    );
  }

  /** Habits are a toggle; a supplement counts doses (1 → 2 → 3 → clear),
   * the count showing in the circle from 2. */
  function renderHabitRow(c: LogCandidate) {
    if (INPUT_KIND[c.item]) return renderMeasureRow(c);
    if (c.itemType === "supplement" && c.itemIdentity !== "") {
      const doses = doseCount(c.itemIdentity);
      return (
        <TapRow
          key={c.key}
          name={c.item}
          accent={accent}
          mark={doses != null && (doses > 1 ? doses : "✓")}
          onTap={() => onCycleDose(c)}
          label={doses != null ? `${c.item}, taken ${doses === 1 ? "once" : `${doses} times`} — tap to change` : `Log ${c.item}`}
        />
      );
    }
    const logged = loggedCount(c) > 0;
    return <TapRow key={c.key} name={c.item} accent={accent} mark={logged && "✓"} onTap={() => onToggle(c)} busy={isPending(c.key)} />;
  }

  /** Symptoms: each tap raises the intensity 1 → 2 → 3, a tap past 3
   * clears it. The level shows as a digit in the row's leading circle. */
  function renderSymptomRow(c: LogCandidate) {
    const current = symptomLevel(c.itemIdentity);
    return (
      <TapRow
        key={c.key}
        name={c.item}
        accent={accent}
        mark={current != null && current}
        onTap={() => onCycleSymptom(c)}
        label={current != null ? `${c.item}, intensity ${current} of 3 — tap to change` : `Mark ${c.item}`}
      />
    );
  }

  const renderItem = type === "outcome" ? renderSymptomRow : renderHabitRow;
  const isMeasure = (c: LogCandidate) => Boolean(INPUT_KIND[c.item]);
  const measureItems = groups.flatMap((g) => g.items.filter(isMeasure));
  const plainGroups = groups.map((g) => ({ category: g.category, items: g.items.filter((c) => !isMeasure(c)) })).filter((g) => g.items.length > 0);

  function renderBrowser() {
    const active = plainGroups.find((g) => g.category === activeCategory) ?? plainGroups[0];
    return (
      <CategoryBrowser
        ariaLabel={`${label} category`}
        accent={accent}
        tabs={plainGroups.map((g) => ({
          id: g.category,
          label: g.category,
          icon: categoryIcon(g.category),
          logged: g.items.filter((c) => loggedCount(c) > 0).length,
        }))}
        activeId={active.category}
        onSelect={onSelectCategory}
        body={<ItemList items={active.items} renderItem={renderItem} />}
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {!searching && plainGroups.length > 1 ? renderBrowser() : renderCards(plainGroups, renderItem)}
      {measureItems.length > 0 && (
        <section className="flex flex-col gap-1.5">
          <SectionHeader className="px-3.5">Measures</SectionHeader>
          <ul className="inset-rows grouped-card">{measureItems.map((c) => renderMeasureRow(c))}</ul>
        </section>
      )}
    </div>
  );
}
