"use client";

import { useEffect, useRef } from "react";
import { navTransition } from "@/lib/navTransition";

/** Fired on `window` when the tab-bar item you're already on is tapped
 * again. A page showing a drill-down screen cancels it (`preventDefault`)
 * and returns to its top screen, like re-tapping an iOS tab bar item. */
export const NAV_RESELECT_EVENT = "lauva:nav-reselect";

/** Gives an in-page detail screen (one that replaces its list) a history
 * entry, so Back and the phone's edge swipe return to the list instead of
 * leaving the page, and re-tapping `tabHref` in the tab bar closes it too.
 * `close` is the screen's own back action; when the screen closes some
 * other way, the entry it pushed is popped. Closing through history or the
 * tab bar slides back like iOS; the screen's own open and ‹ Back wrap their
 * state change in `navTransition` for the same slide. */
export function useDrillDown(open: boolean, close: () => void, tabHref: string | null = null) {
  const closeRef = useRef(close);
  const pushed = useRef(false);
  // Tags the entry this screen pushed, so with one drill-down open inside
  // another, Back closes only the screen whose entry was popped.
  const token = useRef<string | null>(null);

  useEffect(() => {
    closeRef.current = close;
  });

  useEffect(() => {
    if (open && !pushed.current) {
      token.current ??= Math.random().toString(36).slice(2);
      const state = window.history.state ?? {};
      const stack: string[] = Array.isArray(state.drillDowns) ? state.drillDowns : [];
      window.history.pushState({ ...state, drillDowns: [...stack, token.current] }, "");
      pushed.current = true;
    } else if (!open && pushed.current) {
      pushed.current = false;
      window.history.back();
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onPop = (e: PopStateEvent) => {
      if (!pushed.current) return;
      const stack = (e.state as { drillDowns?: unknown } | null)?.drillDowns;
      if (Array.isArray(stack) && stack.includes(token.current)) return;
      pushed.current = false;
      navTransition("back", () => closeRef.current(), e);
    };
    const onReselect = (e: Event) => {
      if (tabHref === null || (e as CustomEvent<string>).detail !== tabHref) return;
      e.preventDefault();
      navTransition("back", () => closeRef.current());
    };
    window.addEventListener("popstate", onPop);
    window.addEventListener(NAV_RESELECT_EVENT, onReselect);
    return () => {
      window.removeEventListener("popstate", onPop);
      window.removeEventListener(NAV_RESELECT_EVENT, onReselect);
    };
  }, [open, tabHref]);
}
