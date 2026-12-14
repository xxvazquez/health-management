"use client";

import { useEffect, useState } from "react";
import { useVisibleDomains, DOMAIN_LABELS, type TrackedDomain } from "@/lib/visibleDomains";
import { GripIcon } from "@/components/ui/icons";
import { CustomIcon } from "@/components/ui/customIcons";
import { CollapsibleManageCard, GROUP_CLS, GROUP_STYLE, GroupNote } from "@/components/manage/ManageSection";
import { SwitchKnob } from "@/components/ui/Switch";
import { TimePicker } from "@/components/ui/DatePicker";
import { useDragReorder } from "@/lib/useDragReorder";
import { fetchHabitReminderTimes, setHabitReminderTime, type HabitReminderTimes } from "@/lib/supabase/habitReminders";

// Log tab order — Food, Symptoms, Supplements, Habits, Stool, Workout,
// Cycle, Coffee, Home — so the toggle list reads left-to-right the same way the tabs
// it controls do.
const DOMAIN_TOGGLE_ORDER: TrackedDomain[] = ["food", "outcome", "supplement", "habit", "stool", "workout", "cycle", "coffee", "home"];

/** Turns a tracked type on/off everywhere it appears — its Log tab and,
 * for Food/Workout/Cycle, its Analytics dashboard link — without deleting
 * or archiving anything underneath. Sections show up on their own once
 * they have data; these toggles override that in either direction. An
 * account-wide display preference (see visibleDomains.tsx). */
export function VisibleSectionsCard({ isDemoData }: { isDemoData: boolean }) {
  const { isVisible, toggle, domainOrder, setDomainOrder } = useVisibleDomains();
  const drag = useDragReorder(domainOrder, (next) => setDomainOrder(next as TrackedDomain[]));
  const [reminders, setReminders] = useState<HabitReminderTimes>({});
  const [remindersLoading, setRemindersLoading] = useState(!isDemoData);
  const [busyDomain, setBusyDomain] = useState<TrackedDomain | null>(null);

  useEffect(() => {
    if (isDemoData) return;
    let cancelled = false;
    fetchHabitReminderTimes()
      .then((rows) => !cancelled && setReminders(rows))
      .catch((err) => console.error("fetchHabitReminderTimes failed", err))
      .finally(() => !cancelled && setRemindersLoading(false));
    return () => {
      cancelled = true;
    };
  }, [isDemoData]);

  async function handleSetReminder(domain: TrackedDomain, time: string | null) {
    setReminders((prev) => {
      const next = { ...prev };
      if (time) next[domain] = time;
      else delete next[domain];
      return next;
    });
    setBusyDomain(domain);
    try {
      await setHabitReminderTime(domain, time);
    } catch (err) {
      console.error("setHabitReminderTime failed", err);
    } finally {
      setBusyDomain(null);
    }
  }

  const shownCount = DOMAIN_TOGGLE_ORDER.filter((d) => isVisible(d)).length;
  const showReminders = !isDemoData && !remindersLoading;

  return (
    <CollapsibleManageCard title="Visible sections" subtitle={`${shownCount} of ${DOMAIN_TOGGLE_ORDER.length} on`} bare>
      <div className={GROUP_CLS} style={GROUP_STYLE}>
        {(drag.order as TrackedDomain[]).map((domain) => {
          const on = isVisible(domain);
          const reminderTime = reminders[domain];
          const busy = busyDomain === domain;
          return (
            <div
              key={domain}
              ref={drag.rowRef(domain)}
              className="flex min-h-11 w-full items-center gap-3 pl-3.5"
              style={drag.dragging === domain ? { background: "var(--surface-1)", boxShadow: "var(--menu-shadow)", position: "relative", zIndex: 1, borderRadius: 10 } : undefined}
            >
              <span className="flex-1 truncate text-sm" style={{ color: "var(--text-primary)" }}>
                {DOMAIN_LABELS[domain]}
              </span>
              {/* Home is counted monthly, so it has no daily reminder. */}
              {showReminders && on && domain !== "home" && (
                <TimePicker
                  value={reminderTime ?? ""}
                  onChange={(t) => void handleSetReminder(domain, t || null)}
                  optional
                  disabled={busy}
                  ariaLabel={`Daily reminder for ${DOMAIN_LABELS[domain]}`}
                  title="Daily reminder"
                  renderTrigger={(open, display) => (
                    <button
                      type="button"
                      onClick={open}
                      disabled={busy}
                      aria-haspopup="dialog"
                      aria-label={`Daily reminder for ${DOMAIN_LABELS[domain]}: ${display || "not set"}`}
                      className="hit-slop flex shrink-0 items-center gap-1 disabled:opacity-40"
                      style={{ color: display ? "var(--ui-accent)" : "var(--text-muted)" }}
                    >
                      <CustomIcon icon="bell" size={17} />
                      {display && <span className="text-xs font-medium tabular-nums">{display}</span>}
                    </button>
                  )}
                />
              )}
              <button
                type="button"
                role="switch"
                aria-checked={on}
                aria-label={DOMAIN_LABELS[domain]}
                onClick={() => toggle(domain)}
                className="hit-slop shrink-0"
              >
                <SwitchKnob on={on} />
              </button>
              <span
                {...drag.handleProps(domain)}
                role="button"
                tabIndex={0}
                aria-label={`Reorder ${DOMAIN_LABELS[domain]} — drag, or use the arrow keys`}
                className="tap-target flex h-11 w-10 shrink-0 items-center justify-center"
                style={{ ...drag.handleProps(domain).style, color: "var(--text-muted)" }}
              >
                <GripIcon size={16} />
              </span>
            </div>
          );
        })}
      </div>
      <GroupNote>Off hides a section on Log and Trends without deleting anything.</GroupNote>
    </CollapsibleManageCard>
  );
}
