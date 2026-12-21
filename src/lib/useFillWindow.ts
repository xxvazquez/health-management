"use client";

import { useLayoutEffect, useRef, useState } from "react";

/** A desktop list/detail split that runs from where it starts to the bottom
 * of the window, so only its columns scroll. While `active`, the footer is
 * hidden (`html[data-conversation]`) and the page itself never scrolls.
 * Put `ref` on the split and `height` in its style. */
export function useFillWindow(active: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | null>(null);
  useLayoutEffect(() => {
    if (!active) return;
    document.documentElement.setAttribute("data-conversation", "");
    const measure = () => {
      const el = ref.current;
      if (!el) return;
      // The page's own bottom padding stays below the split.
      let below = 0;
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) below += parseFloat(getComputedStyle(p).paddingBottom) || 0;
      setHeight(Math.max(320, window.innerHeight - (el.getBoundingClientRect().top + window.scrollY) - below));
    };
    measure();
    window.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("resize", measure);
      document.documentElement.removeAttribute("data-conversation");
    };
  }, [active]);
  return { ref, height };
}
