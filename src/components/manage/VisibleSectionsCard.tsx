"use client";

import { useVisibleDomains, DOMAIN_LABELS, type TrackedDomain } from "@/lib/visibleDomains";
import { GripIcon } from "@/components/ui/icons";
import { CollapsibleManageCard, GROUP_CLS, GroupNote } from "@/components/manage/ManageSection";
import { SwitchKnob } from "@/components/ui/Switch";
import { useDragReorder } from "@/lib/useDragReorder";

// Log tab order — Food, Symptoms, Supplements, Habits, Stool, Workout,
// Cycle, Coffee, Home — so the toggle list reads left-to-right the same way the tabs
// it controls do.
const DOMAIN_TOGGLE_ORDER: TrackedDomain[] = ["food", "outcome", "supplement", "habit", "stool", "workout", "cycle", "coffee", "home"];

/** Turns a tracked type on/off everywhere it appears — its Log tab and,
 * for Food/Workout/Cycle, its Analytics dashboard link — without deleting
 * or archiving anything underneath. Sections show up on their own once
 * they have data; these toggles override that in either direction. An
 * account-wide display preference (see visibleDomains.tsx). */
export function VisibleSectionsCard() {
  const { isVisible, toggle, domainOrder, setDomainOrder } = useVisibleDomains();
  const drag = useDragReorder(domainOrder, (next) => setDomainOrder(next as TrackedDomain[]));
  const shownCount = DOMAIN_TOGGLE_ORDER.filter((d) => isVisible(d)).length;

  return (
    <CollapsibleManageCard title="Visible sections" subtitle={`${shownCount} of ${DOMAIN_TOGGLE_ORDER.length} on`} bare>
      <div className={GROUP_CLS}>
        {(drag.order as TrackedDomain[]).map((domain) => {
          const on = isVisible(domain);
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
