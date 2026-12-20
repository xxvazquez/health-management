"use client";

import { useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { SearchField } from "@/components/ui/SearchField";
import { ChevronIcon, GripIcon, PlusIcon } from "@/components/ui/icons";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ManageRow } from "@/components/ui/ManageRow";
import { CustomIcon, customColorValue, defaultCategoryIcon } from "@/components/ui/customIcons";
import { OpenInLogRow, SectionRow, useSectionMode } from "@/components/manage/ManageSection";
import { TimePicker } from "@/components/ui/DatePicker";
import { type ManageableItem } from "@/lib/useItemActions";
import { categoryComparator } from "@/lib/categoryOrder";
import { useDragReorder } from "@/lib/useDragReorder";
import type { CareEntry } from "@/lib/supabase/careLog";
import { lookupFoodCategory } from "@/taxonomy/classify";
import { normalizeName } from "@/taxonomy/normalizeName";
import { CATEGORIES_BY_TYPE, TYPE_ACCENT, type ItemType } from "@/taxonomy/categories";
import { GARNISH, NOT_COUNTED, NUTRITION_GROUPS, NUTRITION_GROUP_LABEL, isGarnishFood, nutritionGroupsForFood, type NutritionGroupOverride } from "@/taxonomy/nutritionGroups";
import { WORKOUT_UNITS, workoutUnitLabel, type RawItem, type RawCategory, type WorkoutUnit } from "@/lib/types";
import { Sheet } from "@/components/ui/Sheet";
import { FormGroup } from "@/components/ui/FormGroup";
import { RowMenu } from "@/components/ui/RowMenu";
import { usePreferences } from "@/lib/usePreferences";
import { useSupplementTracking } from "@/lib/useSupplementPaper";
import { isUnscheduled, scheduleLabel, type ItemSchedule } from "@/lib/aggregations/schedule";
import { SectionHeader } from "@/components/ui/ListSection";

export const TYPE_SECTIONS: { type: ItemType; label: string; placeholder: string }[] = [
  { type: "food", label: "Food", placeholder: "e.g. Kohlrabi" },
  { type: "habit", label: "Habits", placeholder: "e.g. Stretch before bed" },
  { type: "supplement", label: "Supplements", placeholder: "e.g. Vitamin B12" },
  { type: "outcome", label: "Symptoms", placeholder: "e.g. Joint pain" },
  { type: "workout", label: "Workout", placeholder: "e.g. Running" },
];

/** Display list for a type's category picker — same rule for all four
 * types, food included. Once this type has any real `categories` rows,
 * those rows ARE the list — full stop, so removing a default sticks
 * instead of reappearing. A type with no rows yet (nothing's ever
 * referenced one of its categories) falls back to the built-in defaults;
 * the first time anything actually uses one (`ensureCategoryId`), the
 * whole default set gets materialized into real rows at once, so this
 * flips from "showing defaults" to "showing rows" without ever narrowing
 * down to just the one category that happened to trigger it. */
export function displayCategoryNames(itemType: ItemType, rows: RawCategory[]): string[] {
  const used = rows.filter((r) => r.itemType === itemType).map((r) => r.name);
  return (used.length > 0 ? used : [...CATEGORIES_BY_TYPE[itemType]]).sort(categoryComparator(rows, itemType));
}

/** Borderless, right-aligned value that sits in an EditorField row. */
export const FIELD_VALUE = "min-w-0 flex-1 bg-transparent py-2 text-right text-sm outline-none disabled:opacity-40 [text-align-last:right]";

export const FIELD_VALUE_STYLE = { color: "var(--text-secondary)" } as const;

/** Adds an item by name. Standalone it's a name field with Add; given
 * `search`, it's the section's one search field instead, offering "Add
 * "…"" whenever the text isn't an existing item — the Log page's
 * search-to-add, so a page never stacks two look-alike fields. */
function AddItemForm({
  itemType,
  placeholder,
  categories,
  onAdd,
  search,
  defaultCategory,
}: {
  itemType: ItemType;
  placeholder: string;
  categories: readonly string[];
  onAdd: (name: string, category: string) => Promise<boolean>;
  search?: { value: string; onChange: (value: string) => void; placeholder: string; exists: (name: string) => boolean };
  /** Preselected category — the one most of this section's items use. */
  defaultCategory?: string;
}) {
  const [ownName, setOwnName] = useState("");
  const name = search ? search.value : ownName;
  const setName = search ? search.onChange : setOwnName;
  const [category, setCategory] = useState(defaultCategory ?? "");
  const [busy, setBusy] = useState(false);
  const trimmed = name.trim();
  // Food can often guess its own category from the name; every other type
  // has no classifier to guess from, so it always asks.
  const needsCategory = useMemo(() => {
    if (!trimmed) return false;
    if (itemType === "food") return !lookupFoodCategory(trimmed, categories);
    return true;
  }, [trimmed, itemType, categories]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!trimmed || busy) return;
    setBusy(true);
    const added = await onAdd(trimmed, category);
    if (added) {
      setName("");
      setCategory(defaultCategory ?? "");
    }
    setBusy(false);
  }

  const categoryRow = needsCategory && (
    <label className="flex min-h-11 items-center justify-between gap-3 px-3.5">
      <span className="shrink-0 text-sm" style={{ color: "var(--text-primary)" }}>
        Category
      </span>
      <RowMenu value={category} onChange={setCategory} ariaLabel="Category" options={categories.map((c) => ({ value: c, label: c }))} />
    </label>
  );

  if (search) {
    const canAdd = trimmed.length > 0 && !search.exists(trimmed);
    return (
      <form onSubmit={(e) => (canAdd ? void handleSubmit(e) : e.preventDefault())} className="flex flex-col gap-2">
        <SearchField value={name} onChange={setName} placeholder={search.placeholder} className="w-full" />
        {canAdd && (
          <div className="inset-rows flex flex-col rounded-xl" style={{ background: "var(--surface-1)" }}>
            <button type="submit" disabled={busy} className="flex min-h-11 items-center gap-2 px-3.5 text-left text-sm disabled:opacity-40" style={{ color: "var(--ui-accent)" }}>
              <PlusIcon size={14} />
              <span className="min-w-0 truncate">{busy ? "Adding…" : `Add “${trimmed}”`}</span>
            </button>
            {categoryRow}
          </div>
        )}
      </form>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="inset-rows flex flex-col rounded-xl" style={{ background: "var(--surface-1)" }}>
      <div className="flex min-h-11 items-center gap-2 px-3.5">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={placeholder}
          aria-label={`New ${itemType} name`}
          className="row-control min-w-0 flex-1 bg-transparent py-2 text-sm outline-none"
          style={{ color: "var(--text-primary)" }}
        />
        <button
          type="submit"
          disabled={!trimmed || busy}
          className="shrink-0 py-2 pl-2 text-sm font-semibold disabled:opacity-40"
          style={{ color: "var(--ui-accent)" }}
        >
          {busy ? "Adding…" : "Add"}
        </button>
      </div>
      {categoryRow}
    </form>
  );
}

/** A catalog suggestion (src/taxonomy/polandFoodCatalog.ts) with no real
 * `food_items` row yet — `item.itemIdentity` is the empty-string sentinel
 * the Log page already uses for the same case. Nothing to rename, archive,
 * or recategorize (there's no row to touch), so this is just a name + a
 * one-click way to stop being offered it — clicking Hide materializes it
 * (creates the row) and archives it in the same step. */
function CatalogFoodRow({ item, nested, onHide }: { item: ManageableItem; nested: boolean; onHide: () => void }) {
  return (
    <li className={`flex min-h-11 items-center gap-2 py-2 pr-3.5 ${nested ? NESTED_ROW_PAD : "pl-3.5"}`}>
      <span className="min-w-0 flex-1 text-sm" style={{ color: "var(--text-primary)" }}>
        {item.item}
      </span>
      <button type="button" onClick={onHide} className="tap-target shrink-0 text-sm" style={{ color: "var(--ui-accent)" }}>
        Hide
      </button>
    </li>
  );
}

const CUSTOM_UNIT_SENTINEL = "__custom__";

/** Picks from the units already in use, with "Custom…" for a new one —
 * units are free text (see WORKOUT_UNITS). */
function UnitSelect({
  unit,
  knownUnits,
  busy,
  onSetUnit,
  itemName,
}: {
  unit: WorkoutUnit;
  knownUnits: WorkoutUnit[];
  busy: boolean;
  onSetUnit: (unit: WorkoutUnit) => void;
  itemName: string;
}) {
  const [customEntry, setCustomEntry] = useState<string | null>(null);
  const options = knownUnits.includes(unit) ? knownUnits : [...knownUnits, unit].sort((a, b) => a.localeCompare(b));

  if (customEntry !== null) {
    return (
      <input
        autoFocus
        value={customEntry}
        disabled={busy}
        onChange={(e) => setCustomEntry(e.target.value)}
        onBlur={() => {
          const trimmed = customEntry.trim();
          setCustomEntry(null);
          if (trimmed && trimmed !== unit) onSetUnit(trimmed);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") setCustomEntry(null);
        }}
        placeholder="e.g. laps"
        aria-label={`Custom unit for ${itemName}`}
        className={FIELD_VALUE}
        style={{ color: "var(--ui-accent)" }}
      />
    );
  }

  return (
    <RowMenu
      value={unit}
      disabled={busy}
      onChange={(v) => {
        if (v === CUSTOM_UNIT_SENTINEL) setCustomEntry("");
        else onSetUnit(v);
      }}
      ariaLabel={`Unit for ${itemName}`}
      options={[...options.map((u) => ({ value: u, label: workoutUnitLabel(u) })), { value: CUSTOM_UNIT_SENTINEL, label: "Custom…" }]}
    />
  );
}

/** Corrects the Food dashboard's automatic nutrition-group classification
 * (src/taxonomy/nutritionGroups.ts) for one food — for the occasional case
 * where the keyword match misses an ingredient entirely or picks the wrong
 * group. "Auto" clears the override and reverts to the keyword lookup,
 * shown here so the current automatic result is visible before deciding
 * whether to override it. */
function NutritionGroupSelect({
  itemName,
  override,
  busy,
  onSetNutritionGroup,
}: {
  itemName: string;
  override: NutritionGroupOverride | undefined;
  busy: boolean;
  onSetNutritionGroup: (groupId: NutritionGroupOverride | null) => void;
}) {
  const autoGroups = useMemo(() => nutritionGroupsForFood(itemName), [itemName]);
  const garnish = useMemo(() => isGarnishFood(itemName), [itemName]);
  const autoLabel = autoGroups.length > 0 ? autoGroups.map((g) => NUTRITION_GROUP_LABEL[g]).join(", ") + (garnish ? ", garnish" : "") : "unclassified";

  return (
    <RowMenu
      value={override ?? ""}
      disabled={busy}
      onChange={(v) => onSetNutritionGroup(v ? (v as NutritionGroupOverride) : null)}
      ariaLabel={`Nutrition group for ${itemName}`}
      options={[
        { value: "", label: override ? `Auto (${autoLabel})` : "Auto" },
        { value: NOT_COUNTED, label: "Not counted" },
        ...(autoGroups.length > 0 && !garnish ? [{ value: GARNISH, label: `Garnish (${autoGroups.map((g) => NUTRITION_GROUP_LABEL[g]).join(", ")})` }] : []),
        ...NUTRITION_GROUPS.map((g) => ({ value: g, label: NUTRITION_GROUP_LABEL[g] })),
      ]}
    />
  );
}

/** A label on the left and its value on the right — one row per field in
 * an expanded item, like a Settings form row. */
export function EditorField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex min-h-11 items-center gap-3 px-3.5">
      <span className="shrink-0 text-sm" style={{ color: "var(--text-primary)" }}>
        {label}
      </span>
      <span className="flex min-w-0 flex-1 items-center justify-end gap-2">{children}</span>
    </label>
  );
}

/** Left padding that lines an item up with its category's name, past the
 * category's icon tile. */
const NESTED_ROW_PAD = "pl-[3.375rem]";

/** One tracked item in a Settings list: a fixed-height row (name, short
 * summary, chevron) that opens the item's editor sheet. */
function ItemRow({ item, summary, nested, onOpen }: { item: ManageableItem; summary: string; nested: boolean; onOpen: () => void }) {
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        aria-haspopup="dialog"
        className={`flex min-h-11 w-full items-center gap-2 py-2 pr-3.5 text-left ${nested ? NESTED_ROW_PAD : "pl-3.5"}`}
      >
        <span className="min-w-0 flex-1 text-sm" style={{ color: "var(--text-primary)" }}>
          {item.item}
        </span>
        {summary && (
          <span className="shrink-0 text-sm" style={{ color: "var(--text-muted)" }}>
            {summary}
          </span>
        )}
        <span className="shrink-0" style={{ color: "var(--text-muted)" }}>
          <ChevronIcon dir="right" size={14} />
        </span>
      </button>
    </li>
  );
}

/** A tracked item's editor — rename, category, per-type settings, archive
 * and delete — as grouped rows in a sheet, like an iOS detail screen. */
function ItemEditorSheet({
  item,
  itemType,
  categories,
  linkedDecisions,
  busy,
  onClose,
  onArchiveToggle,
  onRename,
  onChangeCategory,
  onSetReminderTime,
  onSetUnit,
  knownUnits,
  nutritionGroupOverride,
  onSetNutritionGroup,
  onDelete,
}: {
  item: ManageableItem;
  itemType: ItemType;
  categories: readonly string[];
  /** Supplement only — decision entries explaining this item, newest first. */
  linkedDecisions?: CareEntry[];
  busy: boolean;
  onClose: () => void;
  onArchiveToggle: () => void;
  onRename: (newName: string) => void;
  onChangeCategory: (newCategory: string) => void;
  onSetReminderTime?: (time: string | null) => void;
  onSetUnit?: (unit: WorkoutUnit) => void;
  knownUnits: WorkoutUnit[];
  /** Food only — the current per-user override, if any (undefined means
   * automatic keyword classification). */
  nutritionGroupOverride?: NutritionGroupOverride;
  onSetNutritionGroup?: (groupId: NutritionGroupOverride | null) => void;
  onDelete: () => void;
}) {
  const [draft, setDraft] = useState(item.item);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const canRemind = onSetReminderTime && (itemType === "supplement" || itemType === "habit");
  const { prefs, update: updatePrefs } = usePreferences();
  const schedule = prefs.itemSchedules?.[item.itemIdentity];
  function setSchedule(next: ItemSchedule | undefined) {
    const all = { ...prefs.itemSchedules };
    if (next) all[item.itemIdentity] = next;
    else delete all[item.itemIdentity];
    updatePrefs({ itemSchedules: all });
  }
  function toggleDay(day: number) {
    if (schedule?.kind !== "days") return;
    const days = schedule.days.includes(day) ? schedule.days.filter((d) => d !== day) : [...schedule.days, day].sort();
    if (days.length > 0) setSchedule(days.length === 7 ? undefined : { kind: "days", days });
  }
  const canSetUnit = onSetUnit && itemType === "workout";
  const canSetNutritionGroup = onSetNutritionGroup && itemType === "food";
  // Delete is only ever offered for an item with zero logged history — see
  // ManageableItem.hasHistory's doc comment for why (an item with any
  // history can't be hard-deleted, only archived).
  const canDelete = item.hasHistory === false;

  // A typed name saves on Enter, on leaving the field, or on closing the
  // sheet — never lost to a dismiss.
  const committedName = useRef(item.item);
  function commitName() {
    const next = draft.trim();
    if (!next || next === item.item || next === committedName.current) return;
    committedName.current = next;
    onRename(next);
  }

  function saveName(e: FormEvent) {
    e.preventDefault();
    commitName();
  }

  return (
    <Sheet
      title={item.item}
      titleId="manage-item-title"
      onClose={() => {
        commitName();
        onClose();
      }}
    >
      <div className="flex flex-col gap-4">
        <FormGroup>
          <form onSubmit={saveName} className="flex min-h-11 items-center gap-3 px-3.5">
            <span className="shrink-0 text-sm" style={{ color: "var(--text-primary)" }}>
              Name
            </span>
            <input value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={commitName} aria-label={`Rename ${item.item}`} className={FIELD_VALUE} style={FIELD_VALUE_STYLE} />
            {draft.trim() && draft.trim() !== item.item && (
              <button type="submit" disabled={busy} className="shrink-0 py-2 text-sm font-semibold disabled:opacity-40" style={{ color: "var(--ui-accent)" }}>
                Save
              </button>
            )}
          </form>
          <EditorField label="Category">
            <RowMenu
              value={item.category}
              disabled={busy}
              onChange={onChangeCategory}
              ariaLabel={`Category for ${item.item}`}
              options={(categories.includes(item.category) ? categories : [item.category, ...categories]).map((c) => ({ value: c, label: c }))}
            />
          </EditorField>
          {canSetNutritionGroup && (
            <EditorField label="Nutrition">
              <NutritionGroupSelect itemName={item.item} override={nutritionGroupOverride} busy={busy} onSetNutritionGroup={onSetNutritionGroup} />
            </EditorField>
          )}
          {canSetUnit && (
            <EditorField label="Unit">
              <UnitSelect unit={item.unit ?? "kg"} knownUnits={knownUnits} busy={busy} onSetUnit={onSetUnit} itemName={item.item} />
            </EditorField>
          )}
          {canRemind && (
            <EditorField label="Schedule">
              <RowMenu
                value={!schedule ? "daily" : schedule.kind === "weekly" ? `weekly:${schedule.times}` : schedule.kind}
                disabled={busy}
                onChange={(v) => {
                  if (v === "daily") setSchedule(undefined);
                  else if (v === "days") setSchedule({ kind: "days", days: [0, 2, 4] });
                  else if (v === "none" || v === "as-needed") setSchedule({ kind: v });
                  else setSchedule({ kind: "weekly", times: Number(v.split(":")[1]) });
                }}
                ariaLabel={`Schedule for ${item.item}`}
                options={[
                  { value: "daily", label: "Every day" },
                  ...[1, 2, 3, 4, 5, 6].map((n) => ({ value: `weekly:${n}`, label: `${n}× a week` })),
                  { value: "days", label: "Specific days" },
                  itemType === "habit" ? { value: "none", label: "No schedule" } : { value: "as-needed", label: "As needed" },
                ]}
              />
            </EditorField>
          )}
          {canRemind && schedule?.kind === "days" && (
            <div className="flex min-h-11 items-center justify-between gap-1 px-3.5" role="group" aria-label="Days">
              {["M", "T", "W", "T", "F", "S", "S"].map((letter, day) => {
                const on = schedule.days.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => toggleDay(day)}
                    aria-pressed={on}
                    aria-label={["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"][day]}
                    className="hit-slop flex size-8 items-center justify-center rounded-full text-sm font-medium"
                    style={on ? { background: "var(--ui-accent)", color: "var(--on-accent)" } : { color: "var(--text-secondary)" }}
                  >
                    {letter}
                  </button>
                );
              })}
            </div>
          )}
          {canRemind && !isUnscheduled(schedule) && (
            <EditorField label="Reminder">
              <TimePicker
                value={item.reminderTime ?? ""}
                onChange={(t) => onSetReminderTime(t || null)}
                optional
                disabled={busy}
                ariaLabel={`Reminder time for ${item.item}`}
                title="Reminder"
              />
            </EditorField>
          )}
        </FormGroup>

        {linkedDecisions && linkedDecisions.length > 0 && (
          <FormGroup title="Why">
            <div className="px-3.5 py-2.5">
              <SupplementWhyLine decisions={linkedDecisions} />
            </div>
          </FormGroup>
        )}

        <FormGroup>
          <button
            type="button"
            onClick={() => {
              onArchiveToggle();
              onClose();
            }}
            disabled={busy}
            className="flex min-h-11 w-full items-center px-3.5 text-left text-sm disabled:opacity-40"
            style={{ color: "var(--ui-accent)" }}
          >
            {item.isArchived ? "Unarchive" : "Archive"}
          </button>
          {canDelete && (
            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              disabled={busy}
              className="flex min-h-11 w-full items-center px-3.5 text-left text-sm disabled:opacity-40"
              style={{ color: "var(--status-critical)" }}
            >
              Delete
            </button>
          )}
        </FormGroup>
      </div>
      {confirmingDelete && (
        <ConfirmDialog
          title={`Delete ${item.item}?`}
          message="This can't be undone."
          confirmLabel="Delete"
          destructive
          busy={busy}
          onConfirm={() => {
            onDelete();
            onClose();
          }}
          onClose={() => setConfirmingDelete(false)}
        />
      )}
    </Sheet>
  );
}

/** The "why am I taking this" line under a supplement row — the latest
 * linked care-log decision's title, its reasoning on demand, and a count
 * of any older ones. Read-only; decisions are edited in Health → Visits. */
function SupplementWhyLine({ decisions }: { decisions: CareEntry[] }) {
  const [open, setOpen] = useState(false);
  const [latest, ...earlier] = decisions;
  return (
    <div className="text-xs" style={{ color: "var(--text-muted)" }}>
      <button
        type="button"
        onClick={() => latest.body && setOpen((v) => !v)}
        className="flex items-start gap-1 text-left"
        aria-expanded={latest.body ? open : undefined}
      >
        <span style={{ color: "var(--text-secondary)" }}>
          <span style={{ color: "var(--text-muted)" }}>Why: </span>
          {latest.title}
        </span>
        {latest.body && <ChevronIcon dir={open ? "up" : "down"} size={12} />}
      </button>
      {open && latest.body && (
        <p className="mt-0.5" style={{ color: "var(--text-secondary)" }}>
          {latest.body}
        </p>
      )}
      {earlier.length > 0 && (
        <span className="mt-0.5 block">
          +{earlier.length} earlier decision{earlier.length > 1 ? "s" : ""}
        </span>
      )}
    </div>
  );
}

/** Above this many active items a type's list is grouped by category,
 * each group collapsed — a long flat list is the thing to avoid. */
const GROUP_THRESHOLD = 12;

export function ItemSection({
  itemType,
  label,
  placeholder,
  items,
  categories,
  decisionsBySupplementId,
  searchQuery,
  busyIdentity,
  onToggleArchive,
  onRename,
  onChangeCategory,
  onAdd,
  onAddCategory,
  onRemoveCategory,
  onSetCategoryAppearance,
  onReorderCategories,
  categoryAppearanceByName,
  onHideCatalogFood,
  onSetReminderTime,
  onSetUnit,
  nutritionGroupOverrides,
  onSetNutritionGroup,
  onDelete,
}: {
  itemType: ItemType;
  label: string;
  placeholder: string;
  items: ManageableItem[];
  categories: readonly string[];
  /** Supplement section only — decision care-log entries keyed by supplement id. */
  decisionsBySupplementId?: Map<string, CareEntry[]>;
  searchQuery: string;
  busyIdentity: string | null;
  onToggleArchive: (item: ManageableItem) => void;
  onRename: (item: ManageableItem, name: string) => void;
  onChangeCategory: (item: ManageableItem, category: string) => void;
  onAdd: (name: string, category: string) => Promise<boolean>;
  onAddCategory: (name: string) => Promise<void>;
  onRemoveCategory: (name: string) => Promise<void>;
  onSetCategoryAppearance: (name: string, appearance: { icon: string | null; color: string | null }) => Promise<void>;
  onReorderCategories: (orderedNames: string[]) => Promise<void>;
  categoryAppearanceByName: Map<string, { icon: string | null; color: string | null }>;
  /** Food only — materializes a catalog-only suggestion as a real,
   * archived item so it stops being offered on the Log page. */
  onHideCatalogFood?: (name: string, category: string) => Promise<void>;
  /** Supplement/habit only — set from the Manage page, absent everywhere
   * else, gated inside ItemRow. */
  onSetReminderTime?: (item: ManageableItem, time: string | null) => void;
  /** Workout only — set from the Manage page, absent everywhere else,
   * gated inside ItemRow. */
  onSetUnit?: (item: ManageableItem, unit: WorkoutUnit) => void;
  /** Food only — current overrides keyed by normalized item name, and the
   * setter (`null` clears back to automatic), both gated inside ItemRow. */
  nutritionGroupOverrides?: Record<string, NutritionGroupOverride>;
  onSetNutritionGroup?: (item: ManageableItem, groupId: NutritionGroupOverride | null) => void;
  onDelete: (item: ManageableItem) => void;
}) {
  const [archivedOpen, setArchivedOpen] = useState(false);
  const { prefs } = usePreferences();
  const [openCategories, setOpenCategories] = useState<Set<string>>(new Set());
  // The grouped list's own ≡ grips reorder the categories directly.
  const categoryDrag = useDragReorder(categories, (next) => void onReorderCategories(next));
  const [editingIdentity, setEditingIdentity] = useState<string | null>(null);
  const [localQuery, setLocalQuery] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [addingCategory, setAddingCategory] = useState(false);
  const globalQuery = searchQuery.trim().toLowerCase();
  const mode = useSectionMode(label, globalQuery.length > 0);
  const query = globalQuery || localQuery.trim().toLowerCase();
  const isFiltering = query.length > 0;
  const matches = (i: ManageableItem) => i.item.toLowerCase().includes(query);

  const active = items
    .filter((i) => !i.isArchived && (!isFiltering || matches(i)))
    .sort((a, b) => a.item.localeCompare(b.item));
  const archived = items
    .filter((i) => i.isArchived && (!isFiltering || matches(i)))
    .sort((a, b) => a.item.localeCompare(b.item));
  const activeCount = items.filter((i) => !i.isArchived).length;
  const archivedCount = items.length - activeCount;

  // Every unit already in play across this type's items, plus the built-in
  // starting suggestions — the select offers all of them so picking a unit
  // someone else's exercise already uses is one tap, same as picking an
  // existing category. Units aren't first-class rows (unlike categories),
  // so this is derived from usage rather than a stored list.
  const knownUnits =
    itemType === "workout"
      ? Array.from(new Set([...WORKOUT_UNITS, ...items.map((i) => i.unit).filter((u): u is WorkoutUnit => Boolean(u))])).sort((a, b) => a.localeCompare(b))
      : [];

  if (mode === "hidden") return null;
  if (globalQuery && active.length === 0 && archived.length === 0) return null;
  if (mode === "row") {
    return <SectionRow title={label} subtitle={`${activeCount} active${archivedCount > 0 ? ` · ${archivedCount} archived` : ""}`} />;
  }

  const groups = new Map<string, ManageableItem[]>();
  for (const item of active) {
    const list = groups.get(item.category);
    if (list) list.push(item);
    else groups.set(item.category, [item]);
  }
  // On the section's own page every category is listed, empty ones too, so
  // this one list is where categories are arranged, edited and added.
  const grouped = mode === "detail" || items.filter((i) => !i.isArchived).length > GROUP_THRESHOLD;
  if (mode === "detail" && !isFiltering) for (const c of categories) if (!groups.has(c)) groups.set(c, []);
  // In the order the categories are arranged — live while one is dragged.
  const rank = (c: string) => {
    const i = categoryDrag.order.indexOf(c);
    return i === -1 ? Number.MAX_SAFE_INTEGER : i;
  };
  const sortedGroups = Array.from(groups.entries()).sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b));

  async function addCategory(e: FormEvent) {
    e.preventDefault();
    const name = newCategory.trim();
    if (!name || addingCategory) return;
    setAddingCategory(true);
    await onAddCategory(name);
    setNewCategory("");
    setAddingCategory(false);
  }

  function toggleCategory(category: string) {
    setOpenCategories((prev) => {
      const next = new Set(prev);
      if (next.has(category)) next.delete(category);
      else next.add(category);
      return next;
    });
  }

  function renderRow(item: ManageableItem, opts: { archivedRow?: boolean } = {}) {
    if (item.itemIdentity === "") {
      if (opts.archivedRow || !onHideCatalogFood) return null;
      return <CatalogFoodRow key={`catalog:${item.item}`} item={item} nested={grouped} onHide={() => void onHideCatalogFood(item.item, item.category)} />;
    }
    const override = nutritionGroupOverrides?.[normalizeName(item.item)];
    const schedule = prefs.itemSchedules?.[item.itemIdentity];
    const scheduleSummary = (itemType === "supplement" || itemType === "habit") && onSetReminderTime && (schedule || item.reminderTime)
      ? [schedule && scheduleLabel(schedule), !isUnscheduled(schedule) && item.reminderTime].filter(Boolean).join(" · ")
      : "";
    const summary =
      scheduleSummary ||
      (itemType === "workout" && onSetUnit && workoutUnitLabel(item.unit ?? "kg")) ||
      (override && (override === NOT_COUNTED ? "Not counted" : override === GARNISH ? "Garnish" : NUTRITION_GROUP_LABEL[override])) ||
      (!grouped || opts.archivedRow ? item.category : "");
    return <ItemRow key={item.itemIdentity} item={item} summary={summary} nested={grouped && !opts.archivedRow} onOpen={() => setEditingIdentity(item.itemIdentity)} />;
  }

  const editing = editingIdentity ? items.find((i) => i.itemIdentity === editingIdentity) : undefined;

  // A new item starts in the first category, in the order arranged here.
  const firstCategory = categories[0];

  const listBox = "inset-rows rounded-xl";
  const listBoxStyle = { background: "var(--surface-1)" } as const;

  return (
    <div className="flex flex-col gap-1.5">
      {mode === "inline" && (
        <SectionHeader className="px-4">
          {label}
        </SectionHeader>
      )}
      <div className="flex flex-col gap-4">
        {mode === "detail" && itemType === "supplement" && <SupplementTrackingRow />}
        {mode === "detail" ? (
          <AddItemForm
            defaultCategory={firstCategory}
            itemType={itemType}
            placeholder={placeholder}
            categories={categories}
            onAdd={onAdd}
            search={{
              value: localQuery,
              onChange: setLocalQuery,
              placeholder: `Search or add ${label.toLowerCase()}…`,
              exists: (name) => items.some((i) => normalizeName(i.item) === normalizeName(name)),
            }}
          />
        ) : (
          <AddItemForm itemType={itemType} placeholder={placeholder} categories={categories} onAdd={onAdd} defaultCategory={firstCategory} />
        )}

        {active.length === 0 ? (
          // While searching on the section's own page, the Add row already
          // answers "no match".
          mode === "detail" && isFiltering ? null : (
            <p className="text-sm" style={{ color: "var(--text-muted)" }}>
              {isFiltering ? "No match." : "Nothing tracked yet."}
            </p>
          )
        ) : grouped ? (
          <div className={listBox} style={listBoxStyle}>
            {sortedGroups.map(([category, rows]) => {
              const groupOpen = isFiltering || openCategories.has(category);
              const appearance = categoryAppearanceByName.get(normalizeName(category));
              const accent = customColorValue(appearance?.color ?? null) ?? TYPE_ACCENT[itemType];
              return (
                <div
                  key={category}
                  ref={categoryDrag.rowRef(category)}
                  style={categoryDrag.dragging === category ? { background: "var(--surface-1)", boxShadow: "var(--shadow-card)", position: "relative", zIndex: 1 } : undefined}
                >
                  <div className="flex items-center">
                  <button
                    type="button"
                    onClick={() => toggleCategory(category)}
                    disabled={isFiltering}
                    aria-expanded={groupOpen}
                    className="flex min-h-11 min-w-0 flex-1 items-center gap-3 py-2 pl-3.5 text-left"
                  >
                    <span
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md"
                      style={{ color: accent, background: `color-mix(in oklab, ${accent} var(--tint-pct), transparent)` }}
                    >
                      <CustomIcon icon={appearance?.icon ?? defaultCategoryIcon(itemType, category)} size={15} />
                    </span>
                    <span className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>
                      {category}
                    </span>
                    <span className="ml-auto flex items-center gap-1.5 text-sm" style={{ color: "var(--text-muted)" }}>
                      {rows.length}
                      {!isFiltering && (
                        <span className="transition-transform duration-200" style={{ transform: groupOpen ? "rotate(90deg)" : undefined }}>
                          <ChevronIcon dir="right" size={14} />
                        </span>
                      )}
                    </span>
                  </button>
                  {isFiltering ? (
                    <span className="w-3.5 shrink-0" />
                  ) : (
                    <span
                      {...categoryDrag.handleProps(category)}
                      role="button"
                      tabIndex={0}
                      aria-label={`Reorder ${category} — drag, or use the arrow keys`}
                      className="tap-target flex h-11 w-10 shrink-0 items-center justify-center"
                      style={{ ...categoryDrag.handleProps(category).style, color: "var(--text-muted)" }}
                    >
                      <GripIcon size={16} />
                    </span>
                  )}
                  </div>
                  {groupOpen && (
                    <ul className="inset-rows relative [--row-inset:3.375rem] before:absolute before:top-0 before:right-0 before:left-[3.375rem] before:border-t before:border-[var(--gridline)]">
                      {rows.map((item) => renderRow(item))}
                      {mode === "detail" && !isFiltering && (
                        <ManageRow
                          name={category}
                          label={
                            // Inset to line up with the item names above it.
                            <span className="block pl-10" style={{ color: "var(--ui-accent)" }}>
                              Edit category
                            </span>
                          }
                          appearance={{
                            icon: appearance?.icon ?? null,
                            color: appearance?.color ?? null,
                            accent,
                            defaultIcon: defaultCategoryIcon(itemType, category),
                            onIconChange: (icon) => void onSetCategoryAppearance(category, { icon, color: appearance?.color ?? null }),
                            onColorChange: (color) => void onSetCategoryAppearance(category, { icon: appearance?.icon ?? null, color }),
                          }}
                          onDelete={() => void onRemoveCategory(category)}
                        />
                      )}
                    </ul>
                  )}
                </div>
              );
            })}
            {mode === "detail" && !isFiltering && (
              <form onSubmit={addCategory} className="flex min-h-11 items-center gap-2 px-3.5">
                <input
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  placeholder="New category"
                  aria-label="New category name"
                  className="row-control min-w-0 flex-1 bg-transparent py-2 text-sm outline-none"
                  style={{ color: "var(--text-primary)" }}
                />
                <button type="submit" disabled={!newCategory.trim() || addingCategory} className="shrink-0 py-2 pl-2 text-sm font-semibold disabled:opacity-40" style={{ color: "var(--ui-accent)" }}>
                  Add
                </button>
              </form>
            )}
          </div>
        ) : (
          <ul className={listBox} style={listBoxStyle}>
            {active.map((item) => renderRow(item))}
          </ul>
        )}

        {archived.length > 0 && (
          <div className={listBox} style={listBoxStyle}>
            <button
              type="button"
              onClick={() => setArchivedOpen((v) => !v)}
              disabled={isFiltering}
              aria-expanded={isFiltering || archivedOpen}
              className="flex min-h-11 w-full items-center gap-2 px-3.5 text-left"
            >
              <span className="text-sm" style={{ color: "var(--text-primary)" }}>
                Archived
              </span>
              <span className="ml-auto flex items-center gap-1.5 text-sm" style={{ color: "var(--text-muted)" }}>
                {archived.length}
                {!isFiltering && <ChevronIcon dir={archivedOpen ? "down" : "right"} size={14} />}
              </span>
            </button>
            {(isFiltering || archivedOpen) && (
              <ul className="inset-rows border-t opacity-70" style={{ borderColor: "var(--gridline)" }}>
                {archived.map((item) => renderRow(item, { archivedRow: true }))}
              </ul>
            )}
          </div>
        )}

        {mode === "detail" && itemType === "workout" && <OpenInLogRow tab="workout" label="Go to Workout in Log" />}
      </div>

      {editing && (
        <ItemEditorSheet
          key={editing.itemIdentity}
          item={editing}
          itemType={itemType}
          categories={categories}
          linkedDecisions={decisionsBySupplementId?.get(editing.itemIdentity)}
          busy={busyIdentity === editing.itemIdentity}
          onClose={() => setEditingIdentity(null)}
          onArchiveToggle={() => onToggleArchive(editing)}
          onRename={(name) => onRename(editing, name)}
          onChangeCategory={(category) => onChangeCategory(editing, category)}
          onSetReminderTime={onSetReminderTime ? (time) => onSetReminderTime(editing, time) : undefined}
          onSetUnit={onSetUnit ? (unit) => onSetUnit(editing, unit) : undefined}
          knownUnits={knownUnits}
          nutritionGroupOverride={nutritionGroupOverrides?.[normalizeName(editing.item)]}
          onSetNutritionGroup={onSetNutritionGroup ? (groupId) => onSetNutritionGroup(editing, groupId) : undefined}
          onDelete={() => onDelete(editing)}
        />
      )}
    </div>
  );
}

/** Settings → Supplements → Tracking: tapped daily in Log, or kept on the
 * printed sheet and entered by week or month. Yours only; both write the
 * same daily records, so switching never changes any. */
function SupplementTrackingRow() {
  const { method, setMethod } = useSupplementTracking();
  return (
    <FormGroup
      footer={method === "paper" ? "Enter each week or month from the sheet in Log. Reminders pause." : "Each dose logged daily in Log."}
    >
      <div className="flex min-h-11 items-center justify-between gap-3 px-3.5">
        <span className="text-sm" style={{ color: "var(--text-primary)" }}>
          Tracking
        </span>
        <RowMenu
          value={method}
          options={[
            { value: "app", label: "App log" },
            { value: "paper", label: "Paper log" },
          ]}
          onChange={(v) => setMethod(v === "paper" ? "paper" : "app")}
          ariaLabel="Supplement tracking method"
          accent={TYPE_ACCENT.supplement}
        />
      </div>
    </FormGroup>
  );
}

export function toManageable(item: RawItem, itemsWithHistory: Set<string>): ManageableItem {
  return {
    itemIdentity: item.identity,
    item: item.rawName,
    category: item.category,
    isArchived: item.isArchived,
    reminderTime: item.reminderTime,
    unit: item.unit,
    hasHistory: itemsWithHistory.has(item.identity),
  };
}
