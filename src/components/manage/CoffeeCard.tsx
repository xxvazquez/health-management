"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useVisibleDomains } from "@/lib/visibleDomains";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { ChevronIcon } from "@/components/ui/icons";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { AddRow, CollapsibleManageCard, GROUP_CLS, GROUP_STYLE, GroupNote, SaveFailedNote } from "@/components/manage/ManageSection";
import { Sheet } from "@/components/ui/Sheet";
import { FormGroup } from "@/components/ui/FormGroup";
import { createCoffeeOption, defaultCoffeeOptions, deleteCoffeeOption, ensureCoffeeOptions, fetchCoffeeOptions, updateCoffeeOption, type CoffeeOption, type CoffeeOptionKind, type CoffeeOptionPatch } from "@/lib/supabase/coffeeOptions";
import { useCoffee } from "@/lib/useCoffee";
import { OptionKindGroup } from "@/components/manage/StoolOptionsCard";
import { EditorField, FIELD_VALUE, FIELD_VALUE_STYLE } from "@/components/manage/ItemSection";

const COFFEE_OPTION_KINDS: { kind: CoffeeOptionKind; title: string; placeholder: string }[] = [
  { kind: "brewing_type", title: "Brewing types", placeholder: "New brewing type" },
  { kind: "brewing_method", title: "Brewing methods", placeholder: "New brewing method" },
  { kind: "characteristic", title: "Characteristics", placeholder: "New characteristic" },
];

/** Delete for a coffee — only when no cup has been logged with it (the
 * database restricts it otherwise); a logged coffee is hidden instead. */
function CoffeeDeleteRow({ name, cups, onDelete }: { name: string; cups: number; onDelete: () => void }) {
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="flex min-h-11 items-center justify-between gap-4 px-3.5">
      {cups > 0 ? (
        <p className="text-sm" style={{ color: "var(--text-muted)" }}>
          Logged {cups} time{cups === 1 ? "" : "s"} — hide it instead of deleting.
        </p>
      ) : (
        <button type="button" onClick={() => setConfirming(true)} className="min-h-11 flex-1 text-left text-sm" style={{ color: "var(--status-critical)" }}>
          Delete
        </button>
      )}
      {confirming && (
        <ConfirmDialog
          title={`Delete ${name}?`}
          message="This can't be undone."
          confirmLabel="Delete"
          destructive
          onConfirm={() => {
            setConfirming(false);
            onDelete();
          }}
          onClose={() => setConfirming(false)}
        />
      )}
    </div>
  );
}

function demoCoffeeOptionRows(): CoffeeOption[] {
  return COFFEE_OPTION_KINDS.flatMap(({ kind }) =>
    defaultCoffeeOptions(kind).map<CoffeeOption>((label, i) => ({ id: `demo:${kind}:${label}`, kind, label, sortOrder: i, isArchived: false })),
  );
}

/** Every coffee-tracking config in one place: the currency shown next to
 * every price, the three editable chip lists the Log page's Coffee dialog
 * offers, and the coffee catalog itself — add, edit, hide or delete; Log →
 * Coffee can also add one while logging a cup (see CoffeeTab). */
export function CoffeeCard({ isDemoData, searchQuery }: { isDemoData: boolean; searchQuery: string }) {
  const coffee = useCoffee();
  const [rows, setRows] = useState<CoffeeOption[]>(() => (isDemoData ? demoCoffeeOptionRows() : []));
  const [loading, setLoading] = useState(!isDemoData);
  const [busy, setBusy] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [newLabels, setNewLabels] = useState<Record<string, string>>({});
  const [hiddenOpen, setHiddenOpen] = useState<Record<string, boolean>>({});
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [draftBrand, setDraftBrand] = useState("");
  const [draftNotes, setDraftNotes] = useState("");

  useEffect(() => {
    if (isDemoData) return;
    let cancelled = false;
    fetchCoffeeOptions()
      .then((data) => !cancelled && setRows(data))
      .catch((err) => console.error("fetchCoffeeOptions failed", err))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [isDemoData]);

  const query = searchQuery.trim().toLowerCase();
  const isSearching = query.length > 0;

  async function realize(kind: CoffeeOptionKind): Promise<CoffeeOption[]> {
    if (isDemoData || rows.some((r) => r.kind === kind)) return rows;
    const fresh = await ensureCoffeeOptions(kind);
    setRows(fresh);
    return fresh;
  }

  async function run(kind: CoffeeOptionKind, action: (fresh: CoffeeOption[]) => Promise<void>): Promise<boolean> {
    setBusy(true);
    try {
      await action(isDemoData ? rows : await realize(kind));
      setSaveFailed(false);
      return true;
    } catch (err) {
      console.error("coffee option action failed", err);
      setSaveFailed(true);
      return false;
    } finally {
      setBusy(false);
    }
  }

  function entriesFor(kind: CoffeeOptionKind) {
    const mine = rows.filter((r) => r.kind === kind);
    if (mine.length > 0) return [...mine].sort((a, b) => a.sortOrder - b.sortOrder);
    return defaultCoffeeOptions(kind).map<CoffeeOption>((label, i) => ({ id: `default:${kind}:${label}`, kind, label, sortOrder: i, isArchived: false }));
  }

  async function addOption(kind: CoffeeOptionKind) {
    const label = (newLabels[kind] ?? "").trim();
    setNewLabels((p) => ({ ...p, [kind]: "" }));
    if (!label) return;
    if (isDemoData) {
      setRows((prev) => (prev.some((r) => r.kind === kind && r.label.toLowerCase() === label.toLowerCase()) ? prev : [...prev, { id: `demo-coffee-opt-${Date.now()}`, kind, label, sortOrder: 99, isArchived: false }]));
      return;
    }
    const saved = await run(kind, async (fresh) => {
      if (fresh.some((r) => r.kind === kind && r.label.toLowerCase() === label.toLowerCase())) return;
      const sortOrder = Math.max(-1, ...fresh.filter((r) => r.kind === kind).map((r) => r.sortOrder)) + 1;
      const created = await createCoffeeOption(kind, label, sortOrder);
      setRows((prev) => [...prev, created]);
    });
    if (!saved) setNewLabels((p) => (p[kind] ? p : { ...p, [kind]: label }));
  }

  async function patch(option: CoffeeOption, p: CoffeeOptionPatch) {
    if (isDemoData) {
      setRows((prev) => prev.map((r) => (r.id === option.id ? { ...r, ...p, label: p.label?.trim() ?? r.label } : r)));
      return;
    }
    await run(option.kind, async (fresh) => {
      const row = fresh.find((r) => r.kind === option.kind && r.label.toLowerCase() === option.label.toLowerCase()) ?? option;
      const updated = await updateCoffeeOption(row, p);
      setRows((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    });
  }

  async function removeOption(option: CoffeeOption) {
    if (isDemoData) {
      setRows((prev) => prev.filter((r) => r.id !== option.id));
      return;
    }
    await run(option.kind, async (fresh) => {
      const row = fresh.find((r) => r.kind === option.kind && r.label.toLowerCase() === option.label.toLowerCase());
      if (!row) return;
      setRows((prev) => prev.filter((r) => r.id !== row.id));
      await deleteCoffeeOption(row.id);
    });
  }

  function startEditItem(item: { id: string; name: string; brand: string | null; notes: string | null }) {
    setEditingItemId(item.id);
    setDraftName(item.name);
    setDraftBrand(item.brand ?? "");
    setDraftNotes(item.notes ?? "");
  }

  const editingCoffee = coffee.items.data.find((it) => it.id === editingItemId) ?? null;

  const { setVisible } = useVisibleDomains();
  const [newCoffee, setNewCoffee] = useState("");
  // Adding a coffee here also shows the Coffee tab on Log, which otherwise
  // stays hidden until the first cup is logged.
  async function handleAddCoffee(e: FormEvent) {
    e.preventDefault();
    const name = newCoffee.trim();
    if (!name) return;
    setNewCoffee("");
    await coffee.items.add({ name, brand: "", notes: "" });
    setVisible("coffee", true);
  }

  async function saveItemEdit() {
    const item = coffee.items.data.find((it) => it.id === editingItemId);
    if (!item) return;
    setEditingItemId(null);
    await coffee.items.edit(item, { name: draftName, brand: draftBrand, notes: draftNotes });
  }

  const totalActive = COFFEE_OPTION_KINDS.reduce((n, k) => n + entriesFor(k.kind).filter((e) => !e.isArchived).length, 0);
  const items = coffee.items.data.filter((it) => !isSearching || it.name.toLowerCase().includes(query) || (it.brand ?? "").toLowerCase().includes(query));

  return (
    <CollapsibleManageCard
      title="Coffee"
      subtitle={loading ? undefined : `${coffee.items.data.length} ${coffee.items.data.length === 1 ? "coffee" : "coffees"} · ${totalActive} options`}
      forceOpen={isSearching}
      bare
    >
      {saveFailed && <SaveFailedNote />}
      <label className={`${GROUP_CLS} flex min-h-11 items-center gap-3 px-3.5`} style={GROUP_STYLE}>
        <span className="shrink-0 text-sm" style={{ color: "var(--text-primary)" }}>
          Currency
        </span>
        <input
          value={coffee.currency.value}
          onChange={(e) => void coffee.currency.set(e.target.value)}
          maxLength={6}
          aria-label="Currency shown next to coffee prices"
          className={FIELD_VALUE}
          style={FIELD_VALUE_STYLE}
        />
      </label>

      {loading ? (
        <ListSkeleton rows={3} />
      ) : (
        <div className="flex flex-col gap-5">
          {COFFEE_OPTION_KINDS.map(({ kind, title, placeholder }) => {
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
                orderKey={`coffee:${kind}`}
              />
            );
          })}

          <div className="flex flex-col gap-1.5">
            <h3 className="px-4 text-xs font-semibold tracking-wide uppercase" style={{ color: "var(--text-muted)" }}>
              Your coffees
            </h3>
            {isSearching && items.length === 0 ? (
              <GroupNote>No coffee matches that search.</GroupNote>
            ) : (
              <ul className={GROUP_CLS} style={GROUP_STYLE}>
                {items.map((it) => {
                  return (
                    <li key={it.id}>
                      <button
                        type="button"
                        onClick={() => startEditItem(it)}
                        aria-haspopup="dialog"
                        className="flex min-h-11 py-2 w-full items-center gap-2 px-3.5 text-left"
                      >
                        <span className="min-w-0 flex-1 text-sm" style={{ color: it.isArchived ? "var(--text-muted)" : "var(--text-primary)" }}>
                          {it.name}
                        </span>
                        {(it.brand || it.isArchived) && (
                          <span className="shrink-0 text-sm" style={{ color: "var(--text-muted)" }}>
                            {it.isArchived ? "Hidden" : it.brand}
                          </span>
                        )}
                        <span className="shrink-0" style={{ color: "var(--text-muted)" }}>
                          <ChevronIcon dir="right" size={14} />
                        </span>
                      </button>
                    </li>
                  );
                })}
                {!isSearching && <AddRow value={newCoffee} onChange={setNewCoffee} onSubmit={(e) => void handleAddCoffee(e)} placeholder="New coffee" maxLength={80} />}
              </ul>
            )}
            <GroupNote>Coffees are also added from Log → Coffee while you log a cup.</GroupNote>
            {editingCoffee && (
              <Sheet
                title={editingCoffee.name}
                titleId="coffee-item-title"
                onClose={() => {
                  // Closing saves, like every other Settings sheet.
                  const changed =
                    draftName.trim() !== editingCoffee.name ||
                    draftBrand.trim() !== (editingCoffee.brand ?? "") ||
                    draftNotes.trim() !== (editingCoffee.notes ?? "");
                  if (changed && draftName.trim()) void saveItemEdit();
                  setEditingItemId(null);
                }}
              >
                <div className="flex flex-col gap-4">
                  <FormGroup>
                    {(
                      [
                        ["Name", draftName, setDraftName],
                        ["Brand", draftBrand, setDraftBrand],
                        ["Notes", draftNotes, setDraftNotes],
                      ] as const
                    ).map(([label, value, set]) => (
                      <EditorField key={label} label={label}>
                        <input value={value} onChange={(e) => set(e.target.value)} className={FIELD_VALUE} style={FIELD_VALUE_STYLE} />
                      </EditorField>
                    ))}
                  </FormGroup>
                  <FormGroup>
                    <button
                      type="button"
                      onClick={() => {
                        void coffee.items.edit(editingCoffee, { isArchived: !editingCoffee.isArchived });
                        setEditingItemId(null);
                      }}
                      className="flex min-h-11 w-full items-center px-3.5 text-left text-sm"
                      style={{ color: "var(--ui-accent)" }}
                    >
                      {editingCoffee.isArchived ? "Show" : "Hide"}
                    </button>
                    <CoffeeDeleteRow
                      name={editingCoffee.name}
                      cups={coffee.logs.data.filter((l) => l.itemId === editingCoffee.id).length}
                      onDelete={() => {
                        setEditingItemId(null);
                        void coffee.items.remove(editingCoffee.id);
                      }}
                    />
                  </FormGroup>
                </div>
              </Sheet>
            )}
          </div>
        </div>
      )}
    </CollapsibleManageCard>
  );
}

// --- Doctors -------------------------------------------------------
