"use client";

import { ContextMenu, CONTEXT_OPEN_STYLE } from "@/components/ui/ContextMenu";
import type { MoreMenuItem } from "@/components/ui/MoreMenu";
import { StarRating } from "@/components/ui/StarRating";
import { ChevronIcon } from "@/components/ui/icons";
import { COFFEE_ACCENT, STOOL_ACCENT } from "@/components/log/logSections";
import { formatMinutes } from "@/lib/aggregations/common";
import type { TimelineEntry } from "@/lib/logCandidates";
import { TYPE_ACCENT } from "@/taxonomy/categories";
import { INPUT_KIND, bandLabelForValue } from "@/taxonomy/inputKinds";

type TimelineRow =
  | { kind: "entry"; entry: TimelineEntry }
  | { kind: "meal"; mealTag: string; entries: TimelineEntry[] }
  | { kind: "coffee"; key: string; at: string; time: string; name: string };

/** Log → Summary's day timeline: one fixed-height row per entry (a meal's
 * foods folded into one row), each opening its detail sheet. */
export function DayTimeline({
  title,
  rows,
  ratingFor,
  isPending,
  menuItemsFor,
  onOpenMeal,
  onOpenCoffee,
  onOpenEntry,
}: {
  title: string;
  rows: TimelineRow[];
  ratingFor: (mealTag: string) => number | null;
  isPending: (key: string) => boolean;
  menuItemsFor: (entry: TimelineEntry) => MoreMenuItem[];
  onOpenMeal: (mealTag: string) => void;
  onOpenCoffee: () => void;
  onOpenEntry: (key: string) => void;
}) {
  return (
    <div className="flex flex-col gap-2 lg:max-w-xl">
      <h2 className="px-0.5 text-xs font-semibold tracking-wide uppercase" style={{ color: "var(--text-muted)" }}>
        {title}
      </h2>
      <div className="inset-rows rounded-xl border" style={{ borderColor: "var(--border-hairline)", background: "var(--surface-1)" }}>
        {rows.map((row) => {
          if (row.kind === "meal") {
            const latest = row.entries[0];
            const rating = ratingFor(row.mealTag);
            return (
              <button
                key={`meal:${row.mealTag}`}
                type="button"
                onClick={() => onOpenMeal(row.mealTag)}
                aria-haspopup="dialog"
                className="flex min-h-11 w-full items-center gap-2.5 px-3.5 text-left"
              >
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: TYPE_ACCENT.food }} aria-hidden="true" />
                <span className="w-11 shrink-0 text-xs tabular-nums" style={{ color: "var(--text-muted)" }}>
                  {latest.time}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm" style={{ color: "var(--text-primary)" }}>
                  {row.mealTag}
                </span>
                {rating != null && <StarRating value={rating} size="sm" accent={TYPE_ACCENT.food} />}
                <span className="shrink-0 text-right text-xs" style={{ color: "var(--text-secondary)" }}>
                  {row.entries.length} {row.entries.length === 1 ? "food" : "foods"}
                </span>
                <ChevronIcon dir="right" size={13} />
              </button>
            );
          }
          if (row.kind === "coffee") {
            return (
              <button
                key={`coffee:${row.key}`}
                type="button"
                onClick={onOpenCoffee}
                className="flex min-h-11 w-full items-center gap-2.5 px-3.5 py-2 text-left"
              >
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: COFFEE_ACCENT }} aria-hidden="true" />
                <span className="w-11 shrink-0 text-xs tabular-nums" style={{ color: "var(--text-muted)" }}>
                  {row.time}
                </span>
                <span className="min-w-0 flex-1 text-sm" style={{ color: "var(--text-primary)" }}>
                  {row.name}
                </span>
                <span className="shrink-0 text-xs" style={{ color: "var(--text-secondary)" }}>
                  Coffee
                </span>
                <ChevronIcon dir="right" size={13} />
              </button>
            );
          }
          const entry = row.entry;
          const accent = entry.itemType === "stool" ? STOOL_ACCENT : TYPE_ACCENT[entry.itemType];
          const valueSuffix =
            entry.value == null
              ? null
              : INPUT_KIND[entry.item] === "band"
                ? bandLabelForValue(entry.item, entry.value)
                : INPUT_KIND[entry.item] === "duration"
                  ? formatMinutes(entry.value)
                  : entry.itemType === "outcome" && entry.value >= 1
                    ? `Intensity ${entry.value}`
                    : null;
          // A value or time of day says more than a symptom's or habit's category.
          const meta = valueSuffix || entry.mealTag || (entry.itemType === "workout" ? entry.category : null) || null;
          const menuItems = menuItemsFor(entry);
          return (
            // A fixed-height row, tap-through to a detail sheet for
            // anything editable — same idea as Reminders and Calendar,
            // which never expand a row in place.
            <ContextMenu key={entry.key} items={menuItems}>
              {(bind, menuOpen) => (
            <button
              {...bind}
              type="button"
              onClick={() => onOpenEntry(entry.key)}
              className="flex min-h-11 w-full items-center gap-2.5 px-3.5 py-2 text-left"
              style={{ opacity: isPending(entry.key) ? 0.5 : 1, ...(menuOpen ? CONTEXT_OPEN_STYLE : {}) }}
            >
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: accent }} aria-hidden="true" />
              <span className="w-11 shrink-0 text-xs tabular-nums" style={{ color: "var(--text-muted)" }}>
                {entry.time}
              </span>
              <span className="min-w-0 flex-1 text-sm" style={{ color: "var(--text-primary)" }}>
                {entry.item}
              </span>
              {meta && (
                <span className="max-w-[35%] shrink-0 truncate text-right text-xs" style={{ color: "var(--text-secondary)" }}>
                  {meta}
                </span>
              )}
              <ChevronIcon dir="right" size={13} />
            </button>
              )}
            </ContextMenu>
          );
        })}
      </div>
    </div>
  );
}
