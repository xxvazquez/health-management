"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { MobileMenuButton } from "@/components/MobileMenuButton";
import { MEAL_OPTIONS, formatDateLabel, fullDateLabel } from "@/components/log/logSections";
import type { LogLayout } from "@/components/log/useLogLayout";
import { CONTROL_CLS, CONTROL_STYLE } from "@/components/ui/Chip";
import { DatePicker } from "@/components/ui/DatePicker";
import { DemoNotice } from "@/components/ui/DemoNotice";
import { ChevronIcon } from "@/components/ui/icons";
import { MoreMenu, type MoreMenuItem } from "@/components/ui/MoreMenu";
import { PageTitle } from "@/components/ui/PageHeading";
import { MenuSelect } from "@/components/ui/RowMenu";
import { SearchField } from "@/components/ui/SearchField";
import { SegmentedTabs } from "@/components/ui/SegmentedTabs";
import { Sheet } from "@/components/ui/Sheet";
import { TimeField } from "@/components/ui/TimeField";

/** Another screen in Log: a page of its own (`href`) or a section (`onOpen`). */
export type LogScreenLink = { id: string; label: string; active?: boolean; href?: string; onOpen?: () => void };

export type LogHeaderProps = {
  layout: LogLayout;
  /** The day screen or one of its sections: titled with the date. */
  isDay: boolean;
  /** A section or screen shown on its own, named in the title. On a phone
   * that's every section; elsewhere the ones with no tab of their own. */
  title: string | null;
  /** One line under a phone section's title. */
  hint?: string;
  trends?: { href: string; label: string };
  isDemoData: boolean;
  date: string;
  today: string;
  onPreviousDay: () => void;
  onNextDay: () => void;
  onPickDate: (date: string) => void;
  /** Replaces the date in a section that steps by another period (Home by
   * month, Paper entry by week or month). */
  periodStepper?: ReactNode;
  onBack: () => void;
  /** Desktop tabs, and the first rows of a phone's "More in Log". */
  tabs: LogScreenLink[];
  /** Sections without a tab, in the ⋯ menu. */
  more: LogScreenLink[];
  sectionMenu: MoreMenuItem[];
  /** Null where there's nothing to search. */
  search: { open: boolean; value: string; onOpen: () => void; onChange: (value: string) => void; onClose: () => void } | null;
};

function SearchIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m15.5 15.5 5 5" />
    </svg>
  );
}

type DayProps = Pick<LogHeaderProps, "date" | "today" | "onPreviousDay" | "onNextDay" | "onPickDate">;

/** Opens the calendar from the day's name, wherever that is shown. */
function DayPicker({ date, today, onPickDate, label, className }: DayProps & { label: string; className: string }) {
  return (
    <DatePicker
      value={date}
      onChange={(v) => v && onPickDate(v)}
      max={today}
      title="Go to date"
      renderTrigger={(open) => (
        <button type="button" onClick={open} aria-haspopup="dialog" className={`hit-slop flex items-center whitespace-nowrap ${className}`}>
          {label}
          <span style={{ color: "var(--ui-accent)" }} aria-hidden="true">
            <ChevronIcon dir="down" size={13} />
          </span>
        </button>
      )}
    />
  );
}

/** ‹ ›, with the day between them where the title names something else. */
function DayStepper({ date, today, onPreviousDay, onNextDay, children }: DayProps & { children?: ReactNode }) {
  const arrow = "hit-slop flex h-9 w-10 items-center justify-center rounded-control disabled:opacity-30";
  return (
    <div className="control-surface flex h-9 shrink-0 items-center rounded-control">
      <button type="button" onClick={onPreviousDay} aria-label="Previous day" className={arrow} style={{ color: "var(--ui-accent)" }}>
        <ChevronIcon dir="left" size={15} />
      </button>
      {children}
      <button type="button" onClick={onNextDay} disabled={date >= today} aria-label="Next day" className={arrow} style={{ color: "var(--ui-accent)" }}>
        <ChevronIcon dir="right" size={15} />
      </button>
    </div>
  );
}

function ScreenRow({ link, onPick }: { link: LogScreenLink; onPick: () => void }) {
  const cls = "flex min-h-11 w-full items-center justify-between border-b px-3.5 text-left text-sm last:border-b-0";
  const style = { borderColor: "var(--log-line)", color: "var(--text-primary)" };
  const content = (
    <>
      {link.label}
      <span style={{ color: "var(--text-secondary)" }} aria-hidden="true">
        <ChevronIcon dir="right" size={14} />
      </span>
    </>
  );
  return link.href ? (
    <Link href={link.href} className={cls} style={style}>
      {content}
    </Link>
  ) : (
    <button
      type="button"
      onClick={() => {
        onPick();
        link.onOpen?.();
      }}
      className={cls}
      style={style}
    >
      {content}
    </button>
  );
}

export function LogHeader(props: LogHeaderProps) {
  const { layout, isDay, title, hint, trends, isDemoData, date, today, periodStepper, onBack, tabs, more, sectionMenu, search } = props;
  const [moreOpen, setMoreOpen] = useState(false);
  const phone = layout === "phone";
  const desktop = layout === "desktop";

  // A phone opens search from a button or the menu; elsewhere the field is always there.
  const searchField = search && (phone ? search.open : true) && (
    <div className={phone ? "flex items-center gap-3" : "w-52"}>
      <SearchField value={search.value} onChange={search.onChange} placeholder="Search" className="w-full min-w-0 flex-1" autoFocus={phone} />
      {phone && (
        <button type="button" onClick={search.onClose} className="hit-slop text-sm" style={{ color: "var(--ui-accent)" }}>
          Cancel
        </button>
      )}
    </div>
  );
  const moreItems: MoreMenuItem[] = [...sectionMenu, ...(desktop ? more.map((m, i) => ({ label: m.label, separated: i === 0 && sectionMenu.length > 0, onClick: () => m.onOpen?.() })) : [])];

  if (phone && !isDay) {
    return (
      <header className="flex flex-col gap-1.5">
        <div className="flex min-h-9 items-center gap-2">
          <button type="button" onClick={onBack} className="hit-slop mr-auto -ml-1.5 flex items-center gap-0.5 pr-3 text-sm" style={{ color: "var(--ui-accent)" }}>
            <ChevronIcon dir="left" size={18} />
            Log
          </button>
          {trends && (
            <Link href={trends.href} className="hit-slop px-1 text-sm" style={{ color: "var(--ui-accent)" }}>
              {trends.label}
            </Link>
          )}
          {search && !search.open && (
            <button type="button" onClick={search.onOpen} aria-label="Search" className="control-surface hit-slop flex size-9 items-center justify-center rounded-full" style={{ color: "var(--text-primary)" }}>
              <SearchIcon />
            </button>
          )}
          {sectionMenu.length > 0 && <MoreMenu label="Section actions" items={sectionMenu} />}
          <MobileMenuButton />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <PageTitle>{title}</PageTitle>
          {periodStepper ?? (
            <DayStepper {...props}>
              <DayPicker {...props} label={formatDateLabel(date, today)} className="h-9 gap-1 text-sm" />
            </DayStepper>
          )}
        </div>
        {hint && (
          <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
            {hint}
          </p>
        )}
        {searchField}
        {isDemoData && <DemoNotice />}
      </header>
    );
  }

  return (
    <header className="flex flex-col gap-3">
      <div className="flex min-h-9 flex-wrap items-center gap-x-3 gap-y-2">
        <PageTitle>{periodStepper ? title : <DayPicker {...props} label={fullDateLabel(date, today, phone)} className="gap-1.5 font-semibold" />}</PageTitle>
        {periodStepper ?? <DayStepper {...props} />}
        <div className="ml-auto flex items-center gap-2">
          {!phone && searchField}
          {phone ? (
            <button type="button" onClick={() => setMoreOpen(true)} aria-label="More in Log" aria-haspopup="dialog" className="control-surface hit-slop flex size-9 items-center justify-center rounded-full">
              <svg width="17" height="17" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <circle cx="4.5" cy="10" r="1.6" />
                <circle cx="10" cy="10" r="1.6" />
                <circle cx="15.5" cy="10" r="1.6" />
              </svg>
            </button>
          ) : (
            moreItems.length > 0 && <MoreMenu label="More in Log" items={moreItems} />
          )}
          <MobileMenuButton />
        </div>
      </div>
      {phone && searchField}
      {isDemoData && <DemoNotice className="-mt-1" />}
      {desktop && (
        <SegmentedTabs
          ariaLabel="Log screens"
          items={tabs.map((t) => ({ id: t.id, label: t.label, accent: "var(--ui-accent)" }))}
          activeId={tabs.find((t) => t.active)?.id ?? ""}
          onSelect={(id) => tabs.find((t) => t.id === id)?.onOpen?.()}
        />
      )}
      {moreOpen && (
        <Sheet title="More in Log" titleId="more-in-log-title" onClose={() => setMoreOpen(false)}>
          <div className="grouped-card overflow-hidden">
            {tabs
              .filter((t) => !t.active)
              .concat(search ? [{ id: "search", label: "Search", onOpen: search.onOpen }] : [], more)
              .map((link) => (
                <ScreenRow key={link.id} link={link} onPick={() => setMoreOpen(false)} />
              ))}
          </div>
        </Sheet>
      )}
    </header>
  );
}

/** Food's search, meal and time row. */
export function FoodToolbar({
  search,
  onSearchChange,
  meal,
  onMealChange,
  logTime,
  onLogTimeChange,
  timeIsExplicit,
}: {
  search: string;
  onSearchChange: (value: string) => void;
  meal: string;
  onMealChange: (meal: string) => void;
  logTime: string;
  onLogTimeChange: (time: string) => void;
  timeIsExplicit: boolean;
}) {
  return (
    <div className="flex w-full items-center gap-2 lg:max-w-2xl">
      <SearchField value={search} onChange={onSearchChange} placeholder="Search" className="min-w-0 flex-1" />
      {/* Always visible: the automatic pick goes by the time of day and is often wrong. */}
      <MenuSelect
        value={meal}
        options={MEAL_OPTIONS.map((m) => ({ value: m, label: m }))}
        onChange={onMealChange}
        ariaLabel="Meal"
        className={CONTROL_CLS}
        style={{ ...CONTROL_STYLE, color: "var(--ui-accent)" }}
      >
        {meal}
      </MenuSelect>
      <TimeField value={logTime} onChange={onLogTimeChange} explicit={timeIsExplicit} />
    </div>
  );
}
