"use client";

import { ChevronIcon } from "@/components/ui/icons";
import { CustomIcon } from "@/components/ui/customIcons";
import { SECTION_ICON, type LogTab } from "@/components/log/logSections";

/** The phone's Log home: one row per section — icon, name, today's figure,
 * chevron — each opening that section. */
export function LogSectionList({
  sections,
  figures,
  onOpen,
}: {
  sections: { id: LogTab; label: string; accent: string }[];
  figures: Map<LogTab, string>;
  onOpen: (id: LogTab) => void;
}) {
  return (
    <div className="inset-rows rounded-xl border [--row-inset:3.375rem] lg:hidden" style={{ borderColor: "var(--border-hairline)", background: "var(--surface-1)" }}>
      {sections
        .filter((t) => t.id !== "summary")
        .map((t) => {
          const figure = figures.get(t.id);
          return (
            <button key={t.id} type="button" onClick={() => onOpen(t.id)} className="flex min-h-11 w-full items-center gap-3 px-3.5 py-2 text-left">
              <span
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md"
                style={{ color: t.accent, background: `color-mix(in oklab, ${t.accent} var(--tint-pct), transparent)` }}
                aria-hidden="true"
              >
                <CustomIcon icon={SECTION_ICON[t.id]} size={15} />
              </span>
              <span className="min-w-0 flex-1 text-sm font-medium" style={{ color: "var(--text-primary)" }}>
                {t.label}
              </span>
              {figure && (
                <span className="shrink-0 text-sm tabular-nums" style={{ color: "var(--text-secondary)" }}>
                  {figure}
                </span>
              )}
              <span style={{ color: "var(--text-muted)" }}>
                <ChevronIcon dir="right" size={14} />
              </span>
            </button>
          );
        })}
    </div>
  );
}
