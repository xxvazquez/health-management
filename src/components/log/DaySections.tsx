"use client";

import Link from "next/link";
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { ItemMark } from "@/components/log/ItemGrid";
import type { LoggedItem } from "@/components/log/logDerived";
import { SECTION_ICON, type DaySection } from "@/components/log/logSections";
import { TimeField } from "@/components/ui/TimeField";
import { CustomIcon } from "@/components/ui/customIcons";
import { ChevronIcon } from "@/components/ui/icons";

export interface SectionSummary {
  id: DaySection;
  label: string;
  accent: string;
  /** "7 logged", "Day 3"; null with nothing logged. */
  figure: string | null;
  /** The state in words, when there are no items to list. */
  text: string;
  /** What's logged, each with its tick, doses or level. */
  items?: LoggedItem[];
  /** How to use the section, in place of the summary while it's open. */
  hint?: string;
}

/** A section's glyph on a soft tile in its own colour. */
export function SectionIcon({ id, accent }: { id: string; accent: string }) {
  return (
    <span
      className="flex size-7 shrink-0 items-center justify-center rounded-lg"
      style={{ color: accent, background: `color-mix(in oklab, ${accent} var(--tint-pct), transparent)` }}
      aria-hidden="true"
    >
      <CustomIcon icon={SECTION_ICON[id]} size={16} />
    </span>
  );
}

/** The day's entries in a section: every one named, with its mark. */
function LoggedItems({ section }: { section: SectionSummary }) {
  if (!section.items?.length) return <span style={{ color: section.figure ? "var(--text-primary)" : "var(--text-secondary)" }}>{section.text}</span>;
  return (
    <span className="flex flex-wrap gap-x-5 gap-y-1.5" style={{ color: "var(--text-primary)" }}>
      {section.items.map((i) => (
        <span key={i.identity} className="inline-flex items-center gap-1.5">
          {section.id === "outcome" ? <ItemMark level={i.value} /> : <ItemMark doses={section.id === "supplement" ? i.value : 1} />}
          {section.id === "outcome" && <span className="sr-only">level {i.value}</span>}
          {i.name}
        </span>
      ))}
    </span>
  );
}

const accentVar = (accent: string) => ({ "--log-accent": accent }) as CSSProperties;

/** Desktop: each section on one line with what's logged in it, opening in
 * place, one at a time. */
export function SectionAccordion({
  sections,
  openId,
  onToggle,
  children,
}: {
  sections: SectionSummary[];
  openId: DaySection | null;
  onToggle: (id: DaySection) => void;
  /** The open section's content. */
  children: ReactNode;
}) {
  const openRef = useRef<HTMLElement>(null);
  // Closing the section above can leave the one just opened off screen.
  useEffect(() => {
    if (openId && openRef.current && openRef.current.getBoundingClientRect().top < 0) openRef.current.scrollIntoView({ block: "start" });
  }, [openId]);

  return (
    <div className="grouped-card overflow-hidden">
      {sections.map((s) => {
        const open = s.id === openId;
        return (
          <section key={s.id} ref={open ? openRef : undefined} aria-label={s.label} className="border-b last:border-b-0" style={{ borderColor: "var(--log-line)", ...accentVar(s.accent) }}>
            <button
              type="button"
              onClick={() => onToggle(s.id)}
              aria-expanded={open}
              className="grid min-h-14 w-full grid-cols-[200px_minmax(0,1fr)_auto] items-center px-5 py-2.5 text-left text-sm hover:bg-black/[0.02]"
              style={{ background: open ? `color-mix(in oklab, ${s.accent} 9%, transparent)` : undefined }}
            >
              <span className="flex items-center gap-3">
                <SectionIcon id={s.id} accent={s.accent} />
                <strong className="text-base">{s.label}</strong>
              </span>
              {open ? <span style={{ color: "var(--text-secondary)" }}>{s.hint}</span> : <LoggedItems section={s} />}
              <span className="flex items-center gap-3 pl-5" style={{ color: "var(--text-secondary)" }}>
                {s.figure}
                <span style={{ color: s.accent }}>
                  <ChevronIcon dir={open ? "up" : "down"} size={16} />
                </span>
              </span>
            </button>
            {open && (
              <div className="border-t px-5 pt-1.5 pb-3" style={{ borderColor: "var(--log-line)" }}>
                {children}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

/** A phone's sections: icon, name and count, with the day's entries listed
 * under the name. Each opens its own screen. */
export function SectionCards({ sections, onOpen }: { sections: SectionSummary[]; onOpen: (id: DaySection) => void }) {
  return (
    <div className="grouped-card overflow-hidden">
      {sections.map((s) => (
        <button
          key={s.id}
          type="button"
          onClick={() => onOpen(s.id)}
          className="flex w-full gap-3 border-b px-3.5 py-2.5 text-left text-sm last:border-b-0 active:opacity-60"
          style={{ borderColor: "var(--log-line)", ...accentVar(s.accent) }}
        >
          <SectionIcon id={s.id} accent={s.accent} />
          <span className="min-w-0 flex-1">
            <span className="flex min-h-7 items-center gap-2">
              <strong className="flex-1 text-base">{s.label}</strong>
              <span style={{ color: "var(--text-secondary)" }}>{s.figure}</span>
              <span style={{ color: "var(--text-secondary)" }} aria-hidden="true">
                <ChevronIcon dir="right" size={15} />
              </span>
            </span>
            <LoggedItems section={s} />
          </span>
        </button>
      ))}
    </div>
  );
}

export interface SectionRow {
  id: string;
  label: string;
  accent?: string;
  figure?: string | null;
  active?: boolean;
  href?: string;
  onOpen?: () => void;
}

/** A tablet's section column: icon, name and count, the open one tinted in its colour. */
export function SectionColumn({ rows }: { rows: SectionRow[] }) {
  const cls = "flex min-h-12 w-full items-center gap-3 rounded-control px-2.5 py-1 text-left text-sm";
  return (
    <div className="grouped-card p-1.5">
      {rows.map((r) => {
        const accent = r.accent ?? "var(--ui-accent)";
        const style = { background: r.active ? `color-mix(in oklab, ${accent} var(--tint-pct), transparent)` : undefined };
        const content = (
          <>
            <SectionIcon id={r.id} accent={accent} />
            <span className="min-w-0 flex-1">{r.label}</span>
            <span style={{ color: r.active ? "var(--text-primary)" : "var(--text-secondary)" }}>{r.figure}</span>
          </>
        );
        return r.href ? (
          <Link key={r.id} href={r.href} className={cls} style={style}>
            {content}
          </Link>
        ) : (
          <button key={r.id} type="button" onClick={r.onOpen} aria-current={r.active ? "page" : undefined} className={cls} style={style}>
            {content}
          </button>
        );
      })}
    </div>
  );
}

/** Under a section's items: its Trends and Settings links, and the time new entries get. */
export function SectionFooter({
  trends,
  manageHref,
  time,
}: {
  trends?: { href: string; label: string };
  manageHref?: string;
  time?: { value: string; onChange: (time: string) => void; explicit: boolean };
}) {
  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 border-t pt-2.5 text-sm group-data-[layout=desktop]/log:pl-10" style={{ borderColor: "var(--log-line)", color: "var(--ui-accent)" }}>
      {trends && (
        <Link href={trends.href} className="hit-slop">
          {trends.label}
        </Link>
      )}
      {manageHref && (
        <Link href={manageHref} className="hit-slop">
          Manage items
        </Link>
      )}
      {time && (
        <span className="ml-auto flex items-center gap-2" style={{ color: "var(--text-secondary)" }}>
          Time logged
          <TimeField value={time.value} onChange={time.onChange} explicit={time.explicit} />
        </span>
      )}
    </div>
  );
}
