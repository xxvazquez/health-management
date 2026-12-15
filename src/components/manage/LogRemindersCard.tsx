"use client";

import { useEffect, useState } from "react";
import { CollapsibleManageCard } from "@/components/manage/ManageSection";
import { FormGroup } from "@/components/ui/FormGroup";
import { TimePicker } from "@/components/ui/DatePicker";
import { useVisibleDomains, DOMAIN_LABELS, type TrackedDomain } from "@/lib/visibleDomains";
import { fetchHabitReminderTimes, setHabitReminderTime, type HabitReminderTimes } from "@/lib/supabase/habitReminders";

/** Settings → Log reminders: a daily push to log a section, skipped once that day is logged. Home is counted monthly, so it has none. */
export function LogRemindersCard({ isDemoData, searchQuery }: { isDemoData: boolean; searchQuery: string }) {
  const { isVisible, domainOrder } = useVisibleDomains();
  const [reminders, setReminders] = useState<HabitReminderTimes>({});
  const [loading, setLoading] = useState(!isDemoData);
  const [busyDomain, setBusyDomain] = useState<TrackedDomain | null>(null);

  useEffect(() => {
    if (isDemoData) return;
    let cancelled = false;
    fetchHabitReminderTimes()
      .then((rows) => !cancelled && setReminders(rows))
      .catch((err) => console.error("fetchHabitReminderTimes failed", err))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [isDemoData]);

  const domains = domainOrder.filter((d) => d !== "home" && isVisible(d));
  const query = searchQuery.trim().toLowerCase();
  const isSearching = query.length > 0;
  if (isSearching && !`log reminders notifications ${domains.map((d) => DOMAIN_LABELS[d]).join(" ")}`.toLowerCase().includes(query)) return null;

  async function setTime(domain: TrackedDomain, time: string | null) {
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

  const onCount = domains.filter((d) => reminders[d]).length;
  const subtitle = isDemoData || loading ? undefined : onCount ? `${onCount} on` : "Off";

  return (
    <CollapsibleManageCard title="Log reminders" subtitle={subtitle} forceOpen={isSearching} bare>
      <FormGroup footer={isDemoData ? "Sign in to get reminders." : "A daily notification, skipped once that section is logged."}>
        {domains.map((domain) => (
          <div key={domain} className="flex min-h-11 items-center justify-between gap-3 px-3.5">
            <span className="text-sm" style={{ color: "var(--text-primary)" }}>
              {DOMAIN_LABELS[domain]}
            </span>
            <TimePicker
              value={reminders[domain] ?? ""}
              onChange={(t) => void setTime(domain, t || null)}
              optional
              placeholder="Off"
              disabled={isDemoData || loading || busyDomain === domain}
              ariaLabel={`Daily reminder for ${DOMAIN_LABELS[domain]}`}
              title={DOMAIN_LABELS[domain]}
            />
          </div>
        ))}
      </FormGroup>
    </CollapsibleManageCard>
  );
}
