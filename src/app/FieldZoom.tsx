"use client";

import { useEffect } from "react";

/** An iPhone zooms in on a field with small letters, unless the page has a largest scale. It ignores that scale for a
 * pinch, while Android would stop pinching too, so only an iPhone gets it. */
export function FieldZoom() {
  useEffect(() => {
    if (!CSS.supports("-webkit-touch-callout", "none")) return;
    const view = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
    if (view && !view.content.includes("maximum-scale")) view.content += ", maximum-scale=1";
  }, []);
  return null;
}
