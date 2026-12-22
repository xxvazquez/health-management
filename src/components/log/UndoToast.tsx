"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

const SHOWN_MS = 6000;
const noSubscription = () => () => {};

export interface UndoOffer {
  message: string;
  undo: () => void;
}

/** The latest tap that can be taken back. A new tap replaces it. */
export function useUndoOffer() {
  const [offer, setOffer] = useState<UndoOffer | null>(null);
  useEffect(() => {
    if (!offer) return;
    const t = setTimeout(() => setOffer(null), SHOWN_MS);
    return () => clearTimeout(t);
  }, [offer]);
  const dismiss = useCallback(() => setOffer(null), []);
  return { offer, show: setOffer, dismiss };
}

/** What was just logged, with Undo, for a few seconds above the tab bar. */
export function UndoToast({ offer, onDone }: { offer: UndoOffer | null; onDone: () => void }) {
  // A portal has nowhere to go until the page is live.
  const live = useSyncExternalStore(noSubscription, () => true, () => false);
  if (!live) return null;
  return createPortal(
    <div
      role="status"
      className="pointer-events-none fixed inset-x-4 bottom-[calc(58px+env(safe-area-inset-bottom)+0.75rem)] z-30 flex justify-center lg:bottom-6 print:hidden"
    >
      {offer && (
        <div
          className="menu-surface pointer-events-auto flex min-h-12 max-w-full items-center gap-2 pr-1.5 pl-4 text-sm"
          style={{ color: "var(--text-primary)" }}
        >
          <span className="min-w-0">{offer.message}</span>
          <button
            type="button"
            onClick={() => {
              onDone();
              offer.undo();
            }}
            className="min-h-11 shrink-0 rounded-control px-3"
            style={{ color: "var(--ui-accent)" }}
          >
            Undo
          </button>
        </div>
      )}
    </div>,
    document.body,
  );
}
