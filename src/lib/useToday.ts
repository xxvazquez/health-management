"use client";

import { useEffect, useState } from "react";
import { todayLocalISODate } from "@/lib/aggregations/common";
import { todayISO } from "@/components/ui/pickers/dateUtils";

/** Today's local date, kept current: an installed app can sit in memory
 * overnight, so it re-checks when the page comes back into view and once
 * a minute while it's open. By default it's the log day, which rolls over
 * at 3 AM; `calendar` gives the real date, for appointments and due dates. */
export function useToday({ calendar = false }: { calendar?: boolean } = {}): string {
  const read = calendar ? todayISO : todayLocalISODate;
  const [today, setToday] = useState(read);

  useEffect(() => {
    const check = () => setToday(read());
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", check);
    const id = window.setInterval(check, 60_000);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", check);
      window.clearInterval(id);
    };
  }, [read]);

  return today;
}
