"use client";

import clsx from "clsx";
import type { CSSProperties, ReactNode } from "react";
import { TabRail } from "@/components/ui/TabRail";
import { fitColumnWidth } from "@/lib/fitColumnWidth";
import type { LogCandidate } from "@/lib/logCandidates";
import { SectionHeader } from "@/components/ui/ListSection";
import { CustomIcon } from "@/components/ui/customIcons";

/** Item rows A–Z: one list on a phone; from `lg` up as many newspaper
 * columns as fit, reading down each column, each `--col-w` wide. */
const ITEM_COLUMNS_CLS =
  "inset-rows text-sm [--row-inset:3.375rem] lg:columns-(--col-w) lg:gap-x-3 lg:p-1.5 lg:[&>*]:break-inside-avoid lg:[&>*]:rounded-lg lg:[&>*::before]:hidden";

/** Browse-by-category, shared by Food and the other list tabs. On a phone
 * the categories are a scrolling rail above the list; from `lg` up they
 * become a sidebar (Mac Reminders-style) with each category's logged
 * count, so every category stays in view and the list gets the width. */
export function CategoryBrowser({
  ariaLabel,
  accent,
  tabs,
  activeId,
  onSelect,
  body,
}: {
  ariaLabel: string;
  accent: string;
  tabs: { id: string; label: string; icon?: ReactNode; logged: number }[];
  activeId: string;
  onSelect: (id: string) => void;
  body: ReactNode;
}) {
  const activeLabel = tabs.find((t) => t.id === activeId)?.label;
  return (
    <div className="flex flex-col gap-3 lg:grid lg:grid-cols-[auto_minmax(0,1fr)] lg:items-start lg:gap-4">
      <TabRail
        ariaLabel={ariaLabel}
        wrap={false}
        className="lg:hidden"
        style={{ borderColor: "var(--border-hairline)" }}
        items={tabs.map((t) => ({ id: t.id, label: t.label, accent, icon: t.icon }))}
        activeId={activeId}
        onSelect={onSelect}
        tall
      />
      <nav
        aria-label={ariaLabel}
        className="hidden flex-col gap-0.5 grouped-card p-1.5 lg:sticky lg:top-4 lg:flex lg:min-w-52 lg:max-w-72"
      >
        {tabs.map((t) => {
          const active = t.id === activeId;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onSelect(t.id)}
              aria-current={active ? "true" : undefined}
              className={clsx("flex min-h-11 items-center gap-2.5 rounded-lg px-2.5 pointer-fine:min-h-8 text-left text-sm transition-colors", !active && "hover:bg-[var(--page-plane)]")}
              style={{
                background: active ? `color-mix(in oklab, ${accent} var(--tint-pct), transparent)` : "transparent",
                color: "var(--text-primary)",
                fontWeight: active ? 600 : 400,
              }}
            >
              <span className="flex w-4 shrink-0 justify-center" style={{ color: active ? accent : "var(--text-muted)" }} aria-hidden="true">
                {t.icon}
              </span>
              {/* The hidden semibold copy keeps the width the same whichever row is selected. */}
              <span className="grid min-w-0 flex-1">
                <span>{t.label}</span>
                <span className="invisible h-0 font-semibold" aria-hidden="true">
                  {t.label}
                </span>
              </span>
              {t.logged > 0 && (
                <span className="shrink-0 text-xs font-medium tabular-nums" style={{ color: accent }}>
                  {t.logged}
                </span>
              )}
            </button>
          );
        })}
      </nav>
      <div className="flex min-w-0 flex-col gap-1.5">
        <SectionHeader as="p" className="hidden px-3.5 lg:block">
          {activeLabel}
        </SectionHeader>
        {body}
      </div>
    </div>
  );
}

/** The item list for one category, A–Z, its columns wide enough for the
 * longest name. */
export function ItemList({ items, renderItem, ranked = false }: { items: LogCandidate[]; renderItem: (c: LogCandidate) => ReactNode; ranked?: boolean }) {
  const sorted = ranked ? items : [...items].sort((a, b) => a.item.localeCompare(b.item));
  return (
    <div className={clsx(ITEM_COLUMNS_CLS, "grouped-card")} style={{ "--col-w": fitColumnWidth(sorted.map((c) => c.item)) } as CSSProperties}>
      {sorted.map((c) => renderItem(c))}
    </div>
  );
}

/** Every category in one card, each under a header with its icon and item
 * count, its rows laid out as in `ItemList` — search results, or a tab with
 * a single category. One column width across all of them, so they line up. */
export function CategoryCards({
  groups,
  appearance,
  renderItem,
}: {
  groups: { category: string; items: LogCandidate[] }[];
  /** A category's tint and icon. */
  appearance: (category: string) => { color: string; icon: string };
  renderItem: (c: LogCandidate) => ReactNode;
}) {
  if (groups.length === 0) return null;
  const colWidth = fitColumnWidth(groups.flatMap((g) => g.items.map((c) => c.item)));
  return (
    <div className="inset-rows grouped-card" style={{ "--col-w": colWidth } as CSSProperties}>
      {groups.map((group) => {
        const { color, icon } = appearance(group.category);
        return (
          <section key={group.category} aria-label={group.category}>
            <div className="flex min-h-11 items-center gap-3 px-3.5 text-sm" style={{ color: "var(--text-primary)" }}>
              <span
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md"
                style={{ color, background: `color-mix(in oklab, ${color} var(--tint-pct), transparent)` }}
                aria-hidden="true"
              >
                <CustomIcon icon={icon} size={15} />
              </span>
              {group.category}
              <span className="ml-auto" style={{ color: "var(--text-muted)" }}>
                {group.items.length}
              </span>
            </div>
            <div className={clsx(ITEM_COLUMNS_CLS, "border-t")} style={{ borderColor: "var(--gridline)" }}>
              {group.items.map((c) => renderItem(c))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
