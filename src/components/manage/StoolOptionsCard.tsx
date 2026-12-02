"use client";

import { useEffect, useState } from "react";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { ChevronIcon } from "@/components/ui/icons";
import { ManageRow } from "@/components/ui/ManageRow";
import { ReorderGrip, useManageOrder } from "@/components/manage/Reorder";
import { AddRow, CollapsibleManageCard, GROUP_CLS, GROUP_STYLE, GroupNote, SaveFailedNote } from "@/components/manage/ManageSection";
import { SwitchRow } from "@/components/ui/Switch";
import { STOOL_COLOR_SWATCH, type StoolOptionKind } from "@/lib/types";
import { createStoolOption, defaultStoolOptions, deleteStoolOption, ensureStoolOptions, fetchStoolOptions, updateStoolOption, type StoolOption, type StoolOptionPatch } from "@/lib/supabase/stoolOptions";
import { usePreferences } from "@/lib/usePreferences";

const STOOL_OPTION_KINDS: { kind: StoolOptionKind; title: string; placeholder: string }[] = [
  { kind: "color", title: "Colours", placeholder: "New colour" },
  { kind: "characteristic", title: "Characteristics", placeholder: "New characteristic" },
  { kind: "floatation", title: "Floatation", placeholder: "New option" },
  { kind: "symptom", title: "Symptoms", placeholder: "New symptom" },
];

/** One kind of chip option (Stool colours, Coffee brewing types, …): a
 * heading, an add row, the active options as tap-to-edit rows, and a
 * collapsible Hidden group. */
export function OptionKindGroup<T extends { id: string; label: string; isArchived: boolean; swatch?: string | null }>({
  title,
  placeholder,
  newLabel,
  onNewLabelChange,
  onAdd,
  active,
  hidden,
  showHidden,
  canToggleHidden,
  onToggleHidden,
  busy,
  onPatch,
  onDelete,
  withSwatch = false,
  orderKey,
}: {
  title: string;
  placeholder: string;
  newLabel: string;
  onNewLabelChange: (value: string) => void;
  onAdd: () => void;
  active: T[];
  hidden: T[];
  showHidden: boolean;
  canToggleHidden: boolean;
  onToggleHidden: () => void;
  busy: boolean;
  onPatch: (option: T, patch: { label?: string; isArchived?: boolean; swatch?: string }) => void;
  onDelete: (option: T) => void;
  withSwatch?: boolean;
  /** Preferences key for this kind's order (drag ≡) — shared with the Log
   * chips that show these options. */
  orderKey: string;
}) {
  // While searching the list is filtered, so it can't be reordered.
  const reorderable = canToggleHidden;
  const order = useManageOrder(orderKey, active.map((o) => o.id));
  const activeById = new Map(active.map((o) => [o.id, o]));
  const orderedActive = order.order.map((id) => activeById.get(id)).filter((o): o is T => !!o);
  const row = (o: T) => (
    <ManageRow
      key={o.id}
      name={o.label}
      isArchived={o.isArchived}
      busy={busy}
      rowRef={o.isArchived ? undefined : order.rowRef(o.id)}
      lifted={order.dragging === o.id}
      trailing={o.isArchived || !reorderable ? undefined : <ReorderGrip drag={order} id={o.id} label={o.label} />}
      swatch={withSwatch ? { value: o.swatch ?? "#8a5a34", onChange: (value) => onPatch(o, { swatch: value }) } : undefined}
      onRename={(next) => onPatch(o, { label: next })}
      onToggleHide={() => onPatch(o, { isArchived: !o.isArchived })}
      onDelete={() => onDelete(o)}
    />
  );
  return (
    <div className="flex flex-col gap-1.5">
      <h3 className="px-4 text-xs font-semibold tracking-wide uppercase" style={{ color: "var(--text-muted)" }}>
        {title}
      </h3>
      <ul className={GROUP_CLS} style={GROUP_STYLE}>
        {orderedActive.map(row)}
        <AddRow
          value={newLabel}
          onChange={onNewLabelChange}
          onSubmit={(e) => {
            e.preventDefault();
            onAdd();
          }}
          placeholder={placeholder}
          maxLength={60}
          disabled={busy}
        />
      </ul>
      {hidden.length > 0 && (
        <div className={GROUP_CLS} style={GROUP_STYLE}>
          <button
            type="button"
            onClick={onToggleHidden}
            disabled={!canToggleHidden}
            aria-expanded={showHidden}
            className="flex min-h-11 w-full items-center gap-2 px-3.5 text-left"
          >
            <span className="text-sm" style={{ color: "var(--text-primary)" }}>
              Hidden
            </span>
            <span className="ml-auto flex items-center gap-1.5 text-sm" style={{ color: "var(--text-muted)" }}>
              {hidden.length}
              {canToggleHidden && <ChevronIcon dir={showHidden ? "down" : "right"} size={14} />}
            </span>
          </button>
          {showHidden && (
            <ul className="inset-rows border-t opacity-70" style={{ borderColor: "var(--gridline)" }}>
              {hidden.map(row)}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function demoStoolOptionRows(): StoolOption[] {
  return STOOL_OPTION_KINDS.flatMap(({ kind }) =>
    defaultStoolOptions(kind).map<StoolOption>((label, i) => ({
      id: `demo:${kind}:${label}`,
      kind,
      label,
      swatch: kind === "color" ? (STOOL_COLOR_SWATCH[label] ?? null) : null,
      sortOrder: i,
      isArchived: false,
    })),
  );
}

export function StoolOptionsCard({ isDemoData, searchQuery }: { isDemoData: boolean; searchQuery: string }) {
  const [rows, setRows] = useState<StoolOption[]>(() => (isDemoData ? demoStoolOptionRows() : []));
  const [loading, setLoading] = useState(!isDemoData);
  const [busy, setBusy] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [newLabels, setNewLabels] = useState<Record<string, string>>({});
  const [hiddenOpen, setHiddenOpen] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (isDemoData) return;
    let cancelled = false;
    fetchStoolOptions()
      .then((data) => !cancelled && setRows(data))
      .catch((err) => console.error("fetchStoolOptions failed", err))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [isDemoData]);

  const query = searchQuery.trim().toLowerCase();
  const isSearching = query.length > 0;

  /** Materialize the defaults for a kind on first edit, mirroring
   * DoctorSpecialtiesCard's `realize`. */
  async function realize(kind: StoolOptionKind): Promise<StoolOption[]> {
    if (isDemoData || rows.some((r) => r.kind === kind)) return rows;
    const fresh = await ensureStoolOptions(kind);
    setRows(fresh);
    return fresh;
  }

  async function run(kind: StoolOptionKind, action: (fresh: StoolOption[]) => Promise<void>): Promise<boolean> {
    setBusy(true);
    try {
      await action(isDemoData ? rows : await realize(kind));
      setSaveFailed(false);
      return true;
    } catch (err) {
      console.error("stool option action failed", err);
      setSaveFailed(true);
      return false;
    } finally {
      setBusy(false);
    }
  }

  function entriesFor(kind: StoolOptionKind) {
    const mine = rows.filter((r) => r.kind === kind);
    if (mine.length > 0) return [...mine].sort((a, b) => a.sortOrder - b.sortOrder);
    return defaultStoolOptions(kind).map<StoolOption>((label, i) => ({
      id: `default:${kind}:${label}`,
      kind,
      label,
      swatch: kind === "color" ? (STOOL_COLOR_SWATCH[label] ?? null) : null,
      sortOrder: i,
      isArchived: false,
    }));
  }

  async function addOption(kind: StoolOptionKind) {
    const label = (newLabels[kind] ?? "").trim();
    setNewLabels((p) => ({ ...p, [kind]: "" }));
    if (!label) return;
    if (isDemoData) {
      setRows((prev) =>
        prev.some((r) => r.kind === kind && r.label.toLowerCase() === label.toLowerCase())
          ? prev
          : [...prev, { id: `demo-stool-opt-${Date.now()}`, kind, label, swatch: null, sortOrder: 99, isArchived: false }],
      );
      return;
    }
    const saved = await run(kind, async (fresh) => {
      if (fresh.some((r) => r.kind === kind && r.label.toLowerCase() === label.toLowerCase())) return;
      const sortOrder = Math.max(-1, ...fresh.filter((r) => r.kind === kind).map((r) => r.sortOrder)) + 1;
      const created = await createStoolOption(kind, label, sortOrder);
      setRows((prev) => [...prev, created]);
    });
    if (!saved) setNewLabels((p) => (p[kind] ? p : { ...p, [kind]: label }));
  }

  async function patch(option: StoolOption, p: StoolOptionPatch) {
    if (isDemoData) {
      setRows((prev) => prev.map((r) => (r.id === option.id ? { ...r, ...p, label: p.label?.trim() ?? r.label } : r)));
      return;
    }
    await run(option.kind, async (fresh) => {
      const row = fresh.find((r) => r.kind === option.kind && r.label.toLowerCase() === option.label.toLowerCase()) ?? option;
      const updated = await updateStoolOption(row, p);
      setRows((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    });
  }

  async function removeOption(option: StoolOption) {
    if (isDemoData) {
      setRows((prev) => prev.filter((r) => r.id !== option.id));
      return;
    }
    await run(option.kind, async (fresh) => {
      const row = fresh.find((r) => r.kind === option.kind && r.label.toLowerCase() === option.label.toLowerCase());
      if (!row) return;
      setRows((prev) => prev.filter((r) => r.id !== row.id));
      await deleteStoolOption(row.id);
    });
  }

  const { prefs, update: updatePrefs } = usePreferences();

  const totalActive = STOOL_OPTION_KINDS.reduce((n, k) => n + entriesFor(k.kind).filter((e) => !e.isArchived).length, 0);

  return (
    <CollapsibleManageCard
      title="Stool options"
      subtitle={loading ? undefined : `${totalActive} options`}
      forceOpen={isSearching}
      bare
    >
      {saveFailed && <SaveFailedNote />}
      {!isSearching && (
        <div className={`${GROUP_CLS} mb-5`} style={GROUP_STYLE}>
          <SwitchRow
            label="Show last movement on Summary"
            on={prefs.showLastStool === true}
            onChange={(on) => updatePrefs({ showLastStool: on })}
          />
        </div>
      )}
      {loading ? (
        <ListSkeleton rows={3} />
      ) : (
        <div className="flex flex-col gap-5">
          {STOOL_OPTION_KINDS.map(({ kind, title, placeholder }) => {
            const all = entriesFor(kind).filter((e) => !isSearching || e.label.toLowerCase().includes(query));
            const active = all.filter((e) => !e.isArchived);
            const hidden = all.filter((e) => e.isArchived);
            if (isSearching && all.length === 0) return null;
            const showHidden = isSearching || hiddenOpen[kind];
            return (
              <OptionKindGroup
                key={kind}
                title={title}
                placeholder={placeholder}
                newLabel={newLabels[kind] ?? ""}
                onNewLabelChange={(value) => setNewLabels((p) => ({ ...p, [kind]: value }))}
                onAdd={() => void addOption(kind)}
                active={active}
                hidden={hidden}
                showHidden={showHidden}
                canToggleHidden={!isSearching}
                onToggleHidden={() => setHiddenOpen((p) => ({ ...p, [kind]: !p[kind] }))}
                busy={busy}
                onPatch={(o, patchValue) => void patch(o, patchValue)}
                onDelete={(o) => void removeOption(o)}
                withSwatch={kind === "color"}
                orderKey={`stool:${kind}`}
              />
            );
          })}
        </div>
      )}
      <GroupNote>Logged entries keep their value.</GroupNote>
    </CollapsibleManageCard>
  );
}
