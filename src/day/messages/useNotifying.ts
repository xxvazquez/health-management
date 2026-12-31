import { useEffect, useRef } from "react";
import { canNotify, keepNotified, notifying, showUnread, startNotifying } from "@/lib/push";

/** The conversation that a tap on a notification opened the app with. */
export const calledTo = () => window.location.hash.match(/^#message=([\w-]+)$/)?.[1] ?? null;

/** Keeps this device told of messages, and the number on the app's icon right. Without an `owner` it does nothing: in the demo, or with nobody to write to.
 * `onCalled` is a tap on a notification while the app is open, `onArrived` a message that was just announced. */
export function useNotifying(owner: string | undefined, unread: number, onCalled: (talk: string | null) => void, onArrived: () => void) {
  const latest = useRef({ onCalled, onArrived });
  useEffect(() => {
    latest.current = { onCalled, onArrived };
  });
  useEffect(() => {
    // Loading again then doesn't open it once more.
    if (calledTo()) window.history.replaceState(window.history.state, "", window.location.pathname);
  }, []);
  useEffect(() => {
    if (!owner || !canNotify()) return;
    const state = notifying(owner);
    if (state === "on") void keepNotified(owner).catch(() => undefined);
    if (state !== "unasked") return;
    // A phone may only be asked from a tap, so the first one does.
    const ask = () => void startNotifying(owner).catch(() => undefined);
    document.addEventListener("click", ask, { capture: true, once: true });
    return () => document.removeEventListener("click", ask, { capture: true });
  }, [owner]);
  useEffect(() => {
    if (owner && canNotify()) void showUnread(unread);
  }, [owner, unread]);
  useEffect(() => {
    if (!owner || !("serviceWorker" in navigator)) return;
    const hear = ({ data }: MessageEvent) => {
      if (data?.look) latest.current.onArrived();
      if (data && "talk" in data) latest.current.onCalled(data.talk);
    };
    navigator.serviceWorker.addEventListener("message", hear);
    return () => navigator.serviceWorker.removeEventListener("message", hear);
  }, [owner]);
}
