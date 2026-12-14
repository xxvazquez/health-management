"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import type { useData } from "@/lib/DataContext";
import { NAV_RESELECT_EVENT } from "@/lib/useDrillDown";
import { navTransition } from "@/lib/navTransition";
import type { TrackedDomain } from "@/lib/visibleDomains";
import { tabFromUrl, type LogTab } from "@/components/log/logSections";

/** How a section change is recorded in history. */
export type LogHistoryMode = "push" | "replace" | "none";

export interface LogNavigationInput {
  /** The calendar day now (`useToday`). */
  today: string;
  /** DataContext's load status; a hidden section is only left once it isn't "loading". */
  status: ReturnType<typeof useData>["status"];
  isVisible: (domain: TrackedDomain) => boolean;
  /** The sections in the account's order, the first visible one being the fallback. */
  domainOrder: readonly TrackedDomain[];
  /** Runs whenever a section is selected (not on a hidden-section fallback), for the
   * page's own per-section resets. */
  onSelect: (tab: LogTab) => void;
}

export interface LogNavigation {
  tab: LogTab;
  /** The current section, for handlers that outlive a render. */
  tabRef: { readonly current: LogTab };
  date: string;
  setDate: Dispatch<SetStateAction<string>>;
  /** Shows a section; `push` (default) adds a history entry, `replace` rewrites the current one. */
  selectTab: (tab: LogTab, history?: LogHistoryMode) => void;
  /** "‹ Log" on a phone: back to Summary, through history when it's the page underneath. */
  backToList: () => void;
  /** Opens a section from Summary with the iOS push slide on a phone. */
  openSection: (tab: LogTab) => void;
}

/**
 * Which Log section is open and which day it shows. Summary is `/log/`,
 * every other section `/log/?tab=<id>`:
 * - a `?tab=` link opens that section before the first paint;
 * - opening a section pushes one history entry, so Back, forward and the
 *   phone's edge swipe move between Summary and sections;
 * - re-tapping Log in the tab bar or sidebar returns to Summary, or
 *   scrolls Summary to the top;
 * - a section hidden from under you (once data has loaded) falls back to the
 *   first visible one;
 * - left open overnight, the page moves on to the new day unless another
 *   day was picked.
 */
export function useLogNavigation({ today, status, isVisible, domainOrder, onSelect }: LogNavigationInput): LogNavigation {
  const [date, setDate] = useState(today);
  const [tab, setTab] = useState<LogTab>("summary");
  const tabRef = useRef(tab);
  const onSelectRef = useRef(onSelect);
  // Kept current before any handler can run.
  useLayoutEffect(() => {
    tabRef.current = tab;
    onSelectRef.current = onSelect;
  });

  const shownToday = useRef(today);
  useEffect(() => {
    if (shownToday.current === today) return;
    if (date === shownToday.current) setDate(today);
    shownToday.current = today;
  }, [today, date]);

  const selectTab = useCallback((t: LogTab, history: LogHistoryMode = "push") => {
    setTab(t);
    onSelectRef.current(t);
    if (history !== "none") {
      const url = t === "summary" ? window.location.pathname : `${window.location.pathname}?tab=${t}`;
      if (history === "push") window.history.pushState({ logSection: true }, "", url);
      else window.history.replaceState(null, "", url);
    }
  }, []);

  const backToList = useCallback(() => {
    if (window.history.state?.logSection) window.history.back();
    else navTransition("back", () => selectTab("summary", "replace"));
  }, [selectTab]);

  const openSection = useCallback((t: LogTab) => navTransition("forward", () => selectTab(t)), [selectTab]);

  // Before paint, so the first frame is already the linked section.
  useLayoutEffect(() => {
    const requested = tabFromUrl();
    // Reading the URL once on mount — an external read, not a state sync loop.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (requested) selectTab(requested, "none");
  }, [selectTab]);

  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      const next = tabFromUrl() ?? "summary";
      if (next === tabRef.current) selectTab(next, "none");
      else navTransition(next === "summary" ? "back" : "forward", () => selectTab(next, "none"), e);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [selectTab]);

  useEffect(() => {
    const onReselect = (e: Event) => {
      if ((e as CustomEvent<string>).detail !== "/log") return;
      e.preventDefault();
      if (tabRef.current !== "summary") backToList();
      else window.scrollTo({ top: 0, behavior: "smooth" });
    };
    window.addEventListener(NAV_RESELECT_EVENT, onReselect);
    return () => window.removeEventListener(NAV_RESELECT_EVENT, onReselect);
  }, [backToList]);

  // Waits for the first load: until then visibility comes from partial data
  // and would bounce you off a section that's about to appear.
  useEffect(() => {
    if (status === "loading" || tab === "summary" || isVisible(tab)) return;
    const fallback = domainOrder.find((t) => isVisible(t));
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (fallback) setTab(fallback);
  }, [tab, isVisible, status, domainOrder]);

  return { tab, tabRef, date, setDate, selectTab, backToList, openSection };
}
