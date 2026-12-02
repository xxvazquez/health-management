"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { ChevronIcon } from "@/components/ui/icons";
import { ManageRow } from "@/components/ui/ManageRow";
import { ReorderGrip, useManageOrder } from "@/components/manage/Reorder";
import { customColorValue } from "@/components/ui/customIcons";
import { AddRow, CollapsibleManageCard, GROUP_CLS, GROUP_STYLE, GroupNote, SaveFailedNote } from "@/components/manage/ManageSection";
import { createDoctorSpecialty, deleteDoctorSpecialty, ensureDoctorSpecialties, fetchDoctorSpecialties, renameDoctorSpecialty, setDoctorSpecialtyArchived, type DoctorSpecialty } from "@/lib/supabase/doctors";
import { buildDemoDoctorSpecialties } from "@/lib/demoDoctors";
import { DEFAULT_DOCTOR_SPECIALTIES } from "@/lib/doctors";

/** The selectable doctor-type list behind the Medical page's pickers.
 * Built-in defaults show until the user edits one, at which point the whole
 * set is saved as real rows (same "rows win once they exist" rule as item
 * categories). Every type can be renamed, hidden (kept out of the picker,
 * one tap to restore — appointments keep their own frozen type), or
 * deleted. */
export function DoctorSpecialtiesCard({ isDemoData, searchQuery }: { isDemoData: boolean; searchQuery: string }) {
  const [rows, setRows] = useState<DoctorSpecialty[]>(() => (isDemoData ? buildDemoDoctorSpecialties() : []));
  const [loading, setLoading] = useState(!isDemoData);
  const [busy, setBusy] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [newName, setNewName] = useState("");
  const [hiddenOpen, setHiddenOpen] = useState(false);

  useEffect(() => {
    if (isDemoData) return;
    let cancelled = false;
    fetchDoctorSpecialties()
      .then((specialties) => !cancelled && setRows(specialties))
      .catch((err) => console.error("fetchDoctorSpecialties failed", err))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [isDemoData]);

  const entries =
    rows.length > 0
      ? rows.map((r) => ({ key: r.name.toLowerCase(), name: r.name, isArchived: r.isArchived, icon: r.icon, color: r.color }))
      : DEFAULT_DOCTOR_SPECIALTIES.map((name) => ({ key: name.toLowerCase(), name, isArchived: false, icon: null, color: null }));

  const query = searchQuery.trim().toLowerCase();
  const isSearching = query.length > 0;
  const matchesQuery = (e: { name: string }) => !isSearching || e.name.toLowerCase().includes(query);
  // Your own order (drag ≡), shared with every screen that lists doctor types.
  const typeOrder = useManageOrder(
    "doctorTypes",
    entries.filter((e) => !e.isArchived).sort((a, b) => a.name.localeCompare(b.name)).map((e) => e.key),
  );
  const entryByKey = new Map(entries.map((e) => [e.key, e]));
  const active = typeOrder.order.map((k) => entryByKey.get(k)).filter((e): e is (typeof entries)[number] => !!e && !e.isArchived && matchesQuery(e));
  const hidden = entries.filter((e) => e.isArchived && matchesQuery(e)).sort((a, b) => a.name.localeCompare(b.name));

  if (isSearching && active.length === 0 && hidden.length === 0) return null;

  /** Turns the built-in defaults into real rows the first time one is
   * edited, so an edit actually persists — mirrors `ensureCategoryId`. */
  async function realize(): Promise<DoctorSpecialty[]> {
    if (isDemoData || rows.length > 0) return rows;
    const fresh = await ensureDoctorSpecialties();
    setRows(fresh);
    return fresh;
  }

  const findRow = (list: DoctorSpecialty[], name: string) => list.find((r) => r.name.toLowerCase() === name.toLowerCase());

  async function run(action: (fresh: DoctorSpecialty[]) => Promise<void>): Promise<boolean> {
    setBusy(true);
    try {
      await action(isDemoData ? rows : await realize());
      setSaveFailed(false);
      return true;
    } catch (err) {
      console.error("doctor type action failed", err);
      setSaveFailed(true);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    const name = newName.trim();
    setNewName("");
    if (!name) return;
    if (isDemoData) {
      setRows((prev) => {
        const existing = findRow(prev, name);
        if (existing) return prev.map((r) => (r.id === existing.id ? { ...r, isArchived: false } : r));
        return [...prev, { id: `demo-spec-${Date.now()}`, name, nextAppointmentDate: null, isArchived: false, icon: null, color: null }];
      });
      return;
    }
    const saved = await run(async (fresh) => {
      const existing = findRow(fresh, name);
      if (existing) {
        if (existing.isArchived) {
          const updated = await setDoctorSpecialtyArchived(existing, false);
          setRows((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
        }
        return;
      }
      const created = await createDoctorSpecialty(name);
      setRows((prev) => [...prev, created]);
    });
    if (!saved) setNewName((current) => current || name);
  }

  async function handleRename(name: string, nextName: string) {
    const next = nextName.trim();
    if (!next || next.toLowerCase() === name.toLowerCase()) return;
    if (isDemoData) {
      setRows((prev) => prev.map((r) => (r.name.toLowerCase() === name.toLowerCase() ? { ...r, name: next } : r)));
      return;
    }
    await run(async (fresh) => {
      const row = findRow(fresh, name);
      if (!row) return;
      const updated = await renameDoctorSpecialty(row, { name: next });
      setRows((prev) => prev.map((r) => (r.id === row.id ? updated : r)));
    });
  }

  async function handleAppearance(name: string, patch: { icon?: string | null; color?: string | null }) {
    if (isDemoData) {
      setRows((prev) => prev.map((r) => (r.name.toLowerCase() === name.toLowerCase() ? { ...r, ...patch } : r)));
      return;
    }
    await run(async (fresh) => {
      const row = findRow(fresh, name);
      if (!row) return;
      const updated = await renameDoctorSpecialty(row, patch);
      setRows((prev) => prev.map((r) => (r.id === row.id ? updated : r)));
    });
  }

  async function handleArchive(name: string, archived: boolean) {
    if (isDemoData) {
      setRows((prev) => prev.map((r) => (r.name.toLowerCase() === name.toLowerCase() ? { ...r, isArchived: archived } : r)));
      return;
    }
    await run(async (fresh) => {
      const row = findRow(fresh, name);
      if (!row) return;
      const updated = await setDoctorSpecialtyArchived(row, archived);
      setRows((prev) => prev.map((r) => (r.id === row.id ? updated : r)));
    });
  }

  async function handleDelete(name: string) {
    if (isDemoData) {
      setRows((prev) => prev.filter((r) => r.name.toLowerCase() !== name.toLowerCase()));
      return;
    }
    await run(async (fresh) => {
      const row = findRow(fresh, name);
      if (!row) return;
      setRows((prev) => prev.filter((r) => r.id !== row.id));
      await deleteDoctorSpecialty(row.id);
    });
  }

  const rowEl = (e: { key: string; name: string; isArchived: boolean; icon: string | null; color: string | null }) => (
    <ManageRow
      key={e.key}
      name={e.name}
      isArchived={e.isArchived}
      busy={busy}
      rowRef={e.isArchived ? undefined : typeOrder.rowRef(e.key)}
      lifted={typeOrder.dragging === e.key}
      trailing={e.isArchived || isSearching ? undefined : <ReorderGrip drag={typeOrder} id={e.key} label={e.name} />}
      appearance={{
        icon: e.icon,
        color: e.color,
        accent: customColorValue(e.color) ?? "var(--series-3)",
        onIconChange: (icon) => void handleAppearance(e.name, { icon }),
        onColorChange: (color) => void handleAppearance(e.name, { color }),
      }}
      onRename={(next) => void handleRename(e.name, next)}
      onToggleHide={() => void handleArchive(e.name, !e.isArchived)}
      onDelete={() => void handleDelete(e.name)}
    />
  );

  const totalActive = entries.filter((e) => !e.isArchived).length;
  const totalHidden = entries.filter((e) => e.isArchived).length;

  return (
    <CollapsibleManageCard
      title="Doctor types"
      subtitle={loading ? undefined : `${totalActive} active${totalHidden > 0 ? ` · ${totalHidden} hidden` : ""}`}
      forceOpen={isSearching}
      bare
    >
      {saveFailed && <SaveFailedNote />}

      {loading ? (
        <ListSkeleton rows={3} />
      ) : (
        <>
          <ul className={GROUP_CLS} style={GROUP_STYLE}>
            {active.length === 0 && !isSearching && (
              <li className="px-3.5 py-3 text-sm" style={{ color: "var(--text-muted)" }}>
                Every type is hidden.
              </li>
            )}
            {active.map(rowEl)}
            {!isSearching && <AddRow value={newName} onChange={setNewName} onSubmit={handleAdd} placeholder="New doctor type" maxLength={60} label="Add type" />}
          </ul>

          {hidden.length > 0 && (
            <div className={GROUP_CLS} style={GROUP_STYLE}>
              <button
                type="button"
                onClick={() => setHiddenOpen((v) => !v)}
                disabled={isSearching}
                aria-expanded={isSearching || hiddenOpen}
                className="flex min-h-11 w-full items-center gap-2 px-3.5 text-left"
              >
                <span className="text-sm" style={{ color: "var(--text-primary)" }}>
                  Hidden
                </span>
                <span className="ml-auto flex items-center gap-1.5 text-sm" style={{ color: "var(--text-muted)" }}>
                  {hidden.length}
                  {!isSearching && <ChevronIcon dir={hiddenOpen ? "down" : "right"} size={14} />}
                </span>
              </button>
              {(isSearching || hiddenOpen) && (
                <ul className="inset-rows border-t opacity-70" style={{ borderColor: "var(--gridline)" }}>
                  {hidden.map(rowEl)}
                </ul>
              )}
            </div>
          )}
        </>
      )}
      <GroupNote>Logged appointments keep their type.</GroupNote>
    </CollapsibleManageCard>
  );
}

// --- Stool options ---------------------------------------------------
