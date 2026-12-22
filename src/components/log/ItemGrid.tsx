"use client";

import type { CSSProperties, ReactNode } from "react";
import { keepFieldFocus } from "@/components/ui/SearchField";
import { CheckIcon } from "@/components/ui/icons";
import { fitColumnWidth } from "@/lib/fitColumnWidth";

const LEVEL_STYLE: Record<number, CSSProperties> = {
  1: { background: "var(--log-level-1)", color: "var(--log-on-level-1)" },
  2: { background: "var(--log-level-2)", color: "var(--log-on-level-2)" },
  3: { background: "var(--log-level-3)", color: "var(--log-on-level-3)" },
};

/** The square before an item: empty, a tick, a dose count or a symptom's level. */
export function ItemMark({ level, doses }: { level?: number | null; doses?: number | null }) {
  const cls = "flex size-5 shrink-0 items-center justify-center rounded-[5px] text-xs font-semibold tabular-nums group-data-[layout=desktop]/log:size-[18px]";
  if (level != null) {
    return (
      <span className={cls} style={LEVEL_STYLE[level] ?? LEVEL_STYLE[3]} aria-hidden="true">
        {level}
      </span>
    );
  }
  if (doses) {
    return (
      <span className={cls} style={{ background: "var(--log-done)", color: "var(--log-on-step)" }} aria-hidden="true">
        {doses > 1 ? doses : <CheckIcon size={12} />}
      </span>
    );
  }
  return (
    <span className="flex size-5 shrink-0 items-center justify-center group-data-[layout=desktop]/log:size-[18px]" aria-hidden="true">
      <span className="size-[18px] rounded group-data-[layout=desktop]/log:size-4" style={{ background: "var(--log-box)" }} />
    </span>
  );
}

/** One loggable item. The whole cell is the tap area, 44px high on a phone;
 * a long name wraps rather than being cut. */
export function ItemButton({
  name,
  mark,
  on,
  onTap,
  label,
  busy = false,
}: {
  name: string;
  mark: ReactNode;
  on: boolean;
  onTap: () => void;
  label?: string;
  busy?: boolean;
}) {
  return (
    <button
      type="button"
      onMouseDown={keepFieldFocus}
      onClick={onTap}
      disabled={busy}
      aria-pressed={on}
      aria-label={label}
      className="flex min-h-11 w-full min-w-0 items-center gap-2 rounded-md py-1 text-left text-sm active:opacity-60 group-data-[layout=tablet]/log:min-h-[38px] group-data-[layout=desktop]/log:min-h-[38px] group-data-[layout=desktop]/log:pointer-fine:min-h-[30px] group-data-[layout=desktop]/log:pointer-fine:hover:bg-black/[0.04]"
      style={{ color: on ? "var(--text-primary)" : "var(--text-secondary)" }}
    >
      {mark}
      <span className="min-w-0">{name}</span>
    </button>
  );
}

export interface ItemBand {
  key: string;
  title: string;
  /** Item names, for the column width. Absent for a band with its own content. */
  names?: string[];
  content: ReactNode;
}

/** Items under their categories, one category after another: two columns on
 * a phone and tablet, as many as fit beside the category name on desktop.
 * Columns share one width, so items line up from category to category. */
export function ItemBands({ bands }: { bands: ItemBand[] }) {
  const colWidth = fitColumnWidth(bands.flatMap((b) => b.names ?? []), "2rem");
  return (
    <div style={{ "--col-w": colWidth } as CSSProperties}>
      {bands.map((b) => (
        <section
          key={b.key}
          aria-label={b.title}
          className="border-t pt-[7px] first:border-t-0 group-data-[layout=tablet]/log:pt-2 group-data-[layout=tablet]/log:pb-1 group-data-[layout=tablet]/log:first:border-t group-data-[layout=desktop]/log:grid group-data-[layout=desktop]/log:grid-cols-[232px_minmax(0,1fr)] group-data-[layout=desktop]/log:py-[5px] group-data-[layout=desktop]/log:first:border-t"
          style={{ borderColor: "var(--log-line)" }}
        >
          <h3 className="-mb-1 text-sm font-semibold group-data-[layout=tablet]/log:mb-0 group-data-[layout=desktop]/log:mb-0 group-data-[layout=desktop]/log:py-[5px]">{b.title}</h3>
          {b.names ? (
            <div className="grid grid-cols-2 gap-x-2 group-data-[layout=desktop]/log:grid-cols-[repeat(auto-fill,minmax(var(--col-w),1fr))] group-data-[layout=desktop]/log:gap-x-3">
              {b.content}
            </div>
          ) : (
            b.content
          )}
        </section>
      ))}
    </div>
  );
}
