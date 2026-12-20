"use client";

import { MobileMenuButton } from "@/components/MobileMenuButton";
import { HomeMonthStepper } from "@/components/log/HomeTab";
import { MEAL_OPTIONS, formatDateLabel, type LogTab } from "@/components/log/logSections";
import { CONTROL_CLS, CONTROL_STYLE } from "@/components/ui/Chip";
import { DatePicker } from "@/components/ui/DatePicker";
import { DemoNotice } from "@/components/ui/DemoNotice";
import { ChevronIcon } from "@/components/ui/icons";
import { MoreMenu, type MoreMenuItem } from "@/components/ui/MoreMenu";
import { PageTitle } from "@/components/ui/PageHeading";
import { MenuSelect } from "@/components/ui/RowMenu";
import { SearchField } from "@/components/ui/SearchField";
import { SegmentedTabs } from "@/components/ui/SegmentedTabs";
import { TimeField } from "@/components/ui/TimeField";

export type LogHeaderTab = { id: LogTab; label: string; accent: string };

/** The search / meal / time row of a section that logs items. */
export type LogHeaderToolbar = {
  search: string;
  onSearchChange: (value: string) => void;
  /** The meal menu shows only for sections counted per meal. */
  showMeal: boolean;
  meal: string;
  onMealChange: (meal: string) => void;
  logTime: string;
  onLogTimeChange: (time: string) => void;
  timeIsExplicit: boolean;
};

export type LogHeaderProps = {
  tab: LogTab;
  /** The open section's title on a phone (Summary shows "Log"). */
  sectionLabel: string | undefined;
  /** Desktop section tabs, in the account's order. */
  tabs: LogHeaderTab[];
  onSelectTab: (tab: LogTab) => void;
  /** "‹ Log" on a phone. */
  onBack: () => void;
  sectionMenu: MoreMenuItem[];
  isDemoData: boolean;
  date: string;
  today: string;
  onPreviousDay: () => void;
  onNextDay: () => void;
  onPickDate: (date: string) => void;
  homeMonth: string;
  onHomeMonthChange: (month: string) => void;
  /** Steps by month instead of by day (Home, and Supplements on Paper log). */
  monthView: boolean;
  /** Absent for sections without a search/meal/time row. */
  toolbar: LogHeaderToolbar | null;
};

export function LogHeader({
  tab,
  sectionLabel,
  tabs,
  onSelectTab,
  onBack,
  sectionMenu,
  isDemoData,
  date,
  today,
  onPreviousDay,
  onNextDay,
  onPickDate,
  homeMonth,
  onHomeMonthChange,
  monthView,
  toolbar,
}: LogHeaderProps) {
  return (
    /* Phones: title + date, then the tab's controls; a section's actions
     * sit beside "‹ Log" so a long title keeps its row.
     * Desktop: the controls move up into the title row so the tabs get a
     * full row of their own. */
    <div className="flex flex-wrap items-center gap-x-2 gap-y-3">
      {/* Phones drill down: a section opens from the list with "‹ Log"
       * above its own title, like an iOS navigation stack. */}
      {tab !== "summary" && (
        <div className="-mb-1 flex w-full items-center gap-2 lg:hidden">
          <button
            type="button"
            onClick={onBack}
            className="-ml-1 mr-auto flex min-h-9 items-center gap-0.5 text-sm font-medium"
            style={{ color: "var(--ui-accent)" }}
          >
            <ChevronIcon dir="left" size={16} />
            Log
          </button>
          {sectionMenu.length > 0 && <MoreMenu label="Section actions" items={sectionMenu} />}
          <MobileMenuButton />
        </div>
      )}
      <PageTitle className="flex-1 lg:mr-2 lg:flex-none">
        <span className="lg:hidden">{tab === "summary" ? "Log" : sectionLabel}</span>
        <span className="hidden lg:inline">Log</span>
      </PageTitle>
      {monthView ? (
        <HomeMonthStepper month={homeMonth} onChange={onHomeMonthChange} thisMonth={today.slice(0, 7)} today={today} />
      ) : (
        <div className="control-surface flex h-9 shrink-0 items-center rounded-control lg:order-3 lg:ml-auto">
          <button
            type="button"
            onClick={onPreviousDay}
            className="hit-slop flex h-9 w-10 items-center justify-center rounded-control"
            style={{ color: "var(--ui-accent)" }}
            aria-label="Previous day"
          >
            <ChevronIcon dir="left" size={15} />
          </button>
          <DatePicker
            value={date}
            onChange={(v) => v && onPickDate(v)}
            max={today}
            title="Go to date"
            renderTrigger={(open) => (
              <button type="button" onClick={open} aria-label="Pick a date" className="flex h-9 min-w-20 shrink-0 items-center justify-center rounded-lg px-1.5">
                <span className="text-sm font-medium whitespace-nowrap" style={{ color: "var(--text-primary)" }}>
                  {formatDateLabel(date, today)}
                </span>
              </button>
            )}
          />
          <button
            type="button"
            onClick={onNextDay}
            disabled={date >= today}
            className="hit-slop flex h-9 w-10 items-center justify-center rounded-control disabled:opacity-30"
            style={{ color: "var(--ui-accent)" }}
            aria-label="Next day"
          >
            <ChevronIcon dir="right" size={15} />
          </button>
        </div>
      )}
      {sectionMenu.length > 0 && (
        <div className={`lg:order-4 ${tab !== "summary" ? "max-lg:hidden" : ""}`}>
          <MoreMenu label="Section actions" items={sectionMenu} />
        </div>
      )}
      {tab === "summary" && <MobileMenuButton />}

      {isDemoData && <DemoNotice className="order-4 -mt-2 w-full" />}

      {/* The whole-page view switcher — a segmented control (with the
       * domains past the edge folded into "More"). */}
      <SegmentedTabs
        ariaLabel="Tracking domain"
        items={tabs.map((t) => ({ id: t.id, label: t.label, accent: t.accent }))}
        activeId={tab}
        onSelect={(t) => onSelectTab(t)}
        className="order-5 hidden w-full min-w-0 lg:block"
      />
      {toolbar && (
        <div className="order-6 flex w-full items-center gap-2 lg:order-2 lg:w-auto lg:flex-1">
          <SearchField
            value={toolbar.search}
            onChange={toolbar.onSearchChange}
            placeholder="Search"
            className="min-w-0 flex-1"
          />
          {/* The meal tag stays visible — the auto-pick is by time of day
           * and is often wrong (breakfast logged at 11pm), so changing it
           * can't cost a tap. The time, right ~all the time, collapses to
           * a "now" pill. */}
          {toolbar.showMeal && (
            <MenuSelect
              value={toolbar.meal}
              options={MEAL_OPTIONS.map((m) => ({ value: m, label: m }))}
              onChange={toolbar.onMealChange}
              ariaLabel="Meal"
              className={CONTROL_CLS}
              style={{ ...CONTROL_STYLE, color: "var(--ui-accent)" }}
            >
              {toolbar.meal}
            </MenuSelect>
          )}
          <TimeField
            value={toolbar.logTime}
            onChange={toolbar.onLogTimeChange}
            explicit={toolbar.timeIsExplicit}
          />
        </div>
      )}
    </div>
  );
}
