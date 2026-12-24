"use client";

import { useEffect } from "react";

/** Lets the app open without a connection. Not in development, where the
 * names of the files don't change with what is in them. */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  }, []);
  return null;
}
