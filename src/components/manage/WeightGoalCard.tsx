"use client";

import { useEffect, useState } from "react";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { ChevronIcon } from "@/components/ui/icons";
import { CollapsibleManageCard, GROUP_CLS, GROUP_STYLE, GroupNote } from "@/components/manage/ManageSection";
import { clearWeightTarget, fetchWeightTarget, setWeightTarget, type WeightTarget } from "@/lib/supabase/vitals";
import { buildDemoWeightTarget } from "@/lib/demoVitals";
import { FIELD_VALUE, FIELD_VALUE_STYLE } from "@/components/manage/ItemSection";

/** The optional weight-goal range — one per user. Health → Vitals draws it
 * as a shaded band on the weight chart and shows it read-only with an "Edit
 * in Settings" link; the range is set and cleared here. */
export function WeightGoalCard({ isDemoData, searchQuery }: { isDemoData: boolean; searchQuery: string }) {
  const [target, setTarget] = useState<WeightTarget | null>(() => (isDemoData ? buildDemoWeightTarget() : null));
  const [loading, setLoading] = useState(!isDemoData);
  const [editing, setEditing] = useState(false);
  const [low, setLow] = useState("");
  const [high, setHigh] = useState("");

  useEffect(() => {
    if (isDemoData) return;
    let cancelled = false;
    fetchWeightTarget()
      .then((row) => !cancelled && setTarget(row))
      .catch((err) => console.error("fetchWeightTarget failed", err))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [isDemoData]);

  const query = searchQuery.trim().toLowerCase();
  const isSearching = query.length > 0;
  if (isSearching && !"weight goal target range".includes(query)) return null;

  const lo = Number(low.replace(",", "."));
  const hi = Number(high.replace(",", "."));
  const canSave = low.trim() !== "" && high.trim() !== "" && Number.isFinite(lo) && Number.isFinite(hi) && lo > 0 && hi >= lo;

  function startEditing() {
    setLow(target ? String(target.lowKg) : "");
    setHigh(target ? String(target.highKg) : "");
    setEditing(true);
  }

  async function save() {
    const next = { lowKg: lo, highKg: hi };
    setTarget(next);
    setEditing(false);
    if (!isDemoData) await setWeightTarget(next).catch((err) => console.error("setWeightTarget failed", err));
  }

  async function clear() {
    setTarget(null);
    setEditing(false);
    if (!isDemoData) await clearWeightTarget().catch((err) => console.error("clearWeightTarget failed", err));
  }

  return (
    <CollapsibleManageCard
      title="Weight goal"
      subtitle={loading ? undefined : target ? `${target.lowKg}–${target.highKg} kg` : "not set"}
      forceOpen={isSearching}
      bare
    >
      {loading ? (
        <div className="px-4">
          <ListSkeleton rows={3} />
        </div>
      ) : editing ? (
        <div className={GROUP_CLS} style={GROUP_STYLE}>
          <label className="flex min-h-11 items-center gap-3 px-3.5">
            <span className="shrink-0 text-sm" style={{ color: "var(--text-primary)" }}>
              From (kg)
            </span>
            <input
              value={low}
              onChange={(e) => setLow(e.target.value)}
              inputMode="decimal"
              placeholder="64"
              className={`${FIELD_VALUE} tabular-nums`}
              style={FIELD_VALUE_STYLE}
            />
          </label>
          <label className="flex min-h-11 items-center gap-3 px-3.5">
            <span className="shrink-0 text-sm" style={{ color: "var(--text-primary)" }}>
              To (kg)
            </span>
            <input
              value={high}
              onChange={(e) => setHigh(e.target.value)}
              inputMode="decimal"
              placeholder="66"
              className={`${FIELD_VALUE} tabular-nums`}
              style={FIELD_VALUE_STYLE}
            />
          </label>
          <div className="flex min-h-11 items-center justify-between px-3.5">
            <button type="button" onClick={() => setEditing(false)} className="min-h-11 text-sm" style={{ color: "var(--text-secondary)" }}>
              Cancel
            </button>
            <button type="button" disabled={!canSave} onClick={() => void save()} className="min-h-11 text-sm font-semibold disabled:opacity-40" style={{ color: "var(--ui-accent)" }}>
              Save
            </button>
          </div>
        </div>
      ) : target ? (
        <div className={GROUP_CLS} style={GROUP_STYLE}>
          <button type="button" onClick={startEditing} className="flex min-h-11 w-full items-center gap-3 px-3.5 text-left">
            <span className="flex-1 text-sm" style={{ color: "var(--text-primary)" }}>
              Target range
            </span>
            <span className="flex items-center gap-1.5 text-sm tabular-nums" style={{ color: "var(--text-muted)" }}>
              {target.lowKg}–{target.highKg} kg
              <ChevronIcon dir="right" size={14} />
            </span>
          </button>
          <button type="button" onClick={() => void clear()} className="flex min-h-11 w-full items-center px-3.5 text-left text-sm" style={{ color: "var(--status-critical)" }}>
            Clear target
          </button>
        </div>
      ) : (
        <div className={GROUP_CLS} style={GROUP_STYLE}>
          <button type="button" onClick={startEditing} className="flex min-h-11 w-full items-center px-3.5 text-left text-sm" style={{ color: "var(--ui-accent)" }}>
            Set a target range
          </button>
        </div>
      )}
      <GroupNote>A target weight range, drawn as a shaded band on the weight chart in Health &rarr; Vitals.</GroupNote>
    </CollapsibleManageCard>
  );
}
