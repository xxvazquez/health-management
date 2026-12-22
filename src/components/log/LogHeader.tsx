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

const BAR_BUTTON = "flex size-11 shrink-0 items-center justify-center disabled:opacity-30";

function SearchIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m15.5 15.5 5 5" />
    </svg>
  );
}

/** The day as the page's title, between the day arrows. Tapping it opens the calendar. */
function DayTitle({ layout, date, today, onPreviousDay, onNextDay, onPickDate }: Pick<LogHeaderProps, "layout" | "date" | "today" | "onPreviousDay" | "onNextDay" | "onPickDate">) {
  const phone = layout === "phone";
  return (
    <div className="-ml-3.5 flex min-w-0 items-center">
      <button type="button" onClick={onPreviousDay} aria-label="Previous day" className={BAR_BUTTON}>
        <ChevronIcon dir="left" size={18} />
      </button>
      <h1 className={`min-w-0 font-semibold ${phone ? "text-base" : "text-2xl leading-tight tracking-tight"}`}>
        <DatePicker
          value={date}
          onChange={(v) => v && onPickDate(v)}
          max={today}
          title="Go to date"
          renderTrigger={(open) => (
            <button type="button" onClick={open} aria-haspopup="dialog" className="flex min-h-11 items-center gap-1.5 text-left">
              <strong>{fullDateLabel(date, today, phone)}</strong>
              <ChevronIcon dir="down" size={phone ? 13 : 16} />
            </button>
          )}
        />
      </h1>
      <button type="button" onClick={onNextDay} disabled={date >= today} aria-label="Next day" className={BAR_BUTTON}>
        <ChevronIcon dir="right" size={18} />
      </button>
    </div>
  );
}

function ScreenRow({ link, onPick }: { link: LogScreenLink; onPick: () => void }) {
  const cls = "flex min-h-11 w-full items-center justify-between border-t text-left text-sm first:border-t-0";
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
  const { layout, isDay, title, hint, trends, isDemoData, date, today, onPickDate, periodStepper, onBack, tabs, more, sectionMenu, search } = props;
  const [moreOpen, setMoreOpen] = useState(false);
  const phone = layout === "phone";
  const desktop = layout === "desktop";

  const searchButton = search && !search.open && (
    <button type="button" onClick={search.onOpen} aria-label="Search" className={BAR_BUTTON}>
      <SearchIcon />
    </button>
  );
  const searchField = search?.open && (
    <div className="flex items-center gap-3 pt-1 pb-2 lg:max-w-xl">
      <SearchField value={search.value} onChange={search.onChange} placeholder="Search" className="min-w-0 flex-1" autoFocus />
      <button type="button" onClick={search.onClose} className="hit-slop text-sm" style={{ color: "var(--ui-accent)" }}>
        Cancel
      </button>
    </div>
  );
  const moreItems: MoreMenuItem[] = [...sectionMenu, ...(desktop ? more.map((m, i) => ({ label: m.label, separated: i === 0, onClick: () => m.onOpen?.() })) : [])];

  if (phone && !isDay) {
    return (
      <header className="log-band -mx-4 -mt-5 px-4 pt-1 pb-2.5 sm:-mx-6 sm:-mt-6 sm:px-6">
        <div className="flex min-h-11 items-center gap-2">
          <button type="button" onClick={onBack} className="mr-auto -ml-1.5 flex min-h-11 items-center gap-0.5 pr-3 text-sm" style={{ color: "var(--ui-accent)" }}>
            <ChevronIcon dir="left" size={18} />
            Log
          </button>
          {trends && (
            <Link href={trends.href} className="flex min-h-11 items-center px-1 text-sm" style={{ color: "var(--ui-accent)" }}>
              {trends.label}
            </Link>
          )}
          {searchButton}
          {sectionMenu.length > 0 && <MoreMenu label="Section actions" items={sectionMenu} />}
          <MobileMenuButton />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <PageTitle>{title}</PageTitle>
          {periodStepper}
        </div>
        {!periodStepper && (
          <div className="flex min-h-7 flex-wrap items-center gap-x-3 text-sm" style={{ color: "var(--text-secondary)" }}>
            <DatePicker
              value={date}
              onChange={(v) => v && onPickDate(v)}
              max={today}
              title="Go to date"
              renderTrigger={(open) => (
                <button type="button" onClick={open} aria-haspopup="dialog" className="hit-slop flex items-center gap-1" style={{ color: "var(--ui-accent)" }}>
                  {formatDateLabel(date, today)}
                  <ChevronIcon dir="down" size={12} />
                </button>
              )}
            />
            {hint && <span>{hint}</span>}
          </div>
        )}
        {searchField}
        {isDemoData && <DemoNotice className="pt-1" />}
      </header>
    );
  }

  return (
    <header className="log-band -mx-4 -mt-5 px-4 py-1 sm:-mx-6 sm:-mt-6 sm:px-6 sm:py-3 lg:-mx-8 lg:-mt-8 lg:px-8 lg:py-3.5">
      <div className="flex min-h-11 flex-wrap items-center gap-x-2">
        {periodStepper ? (
          <div className="flex flex-wrap items-center gap-3">
            <PageTitle>{title}</PageTitle>
            {periodStepper}
          </div>
        ) : (
          <DayTitle {...props} />
        )}
        <div className="ml-auto flex items-center gap-2">
          {desktop && (
            <nav aria-label="Log screens" className="mr-2 flex items-center gap-7">
              {tabs.map((t) => {
                const cls = "hit-slop border-b-[3px] pt-2 pb-1 text-sm whitespace-nowrap";
                const style = t.active ? { borderColor: "var(--log-done)", color: "var(--text-primary)" } : { borderColor: "transparent", color: "var(--text-secondary)" };
                return t.href ? (
                  <Link key={t.id} href={t.href} className={cls} style={style}>
                    {t.label}
                  </Link>
                ) : (
                  <button key={t.id} type="button" onClick={t.onOpen} aria-current={t.active ? "page" : undefined} className={cls} style={style}>
                    {t.label}
                  </button>
                );
              })}
            </nav>
          )}
          {!phone && searchButton}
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
      {searchField}
      {isDemoData && <DemoNotice className="pb-1" />}
      {moreOpen && (
        <Sheet title="More in Log" titleId="more-in-log-title" onClose={() => setMoreOpen(false)}>
          <div>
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
