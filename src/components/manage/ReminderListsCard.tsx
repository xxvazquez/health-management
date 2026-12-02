"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { ManageRow } from "@/components/ui/ManageRow";
import { ReorderGrip, useManageOrder } from "@/components/manage/Reorder";
import { customColorValue } from "@/components/ui/customIcons";
import { AddRow, CollapsibleManageCard, GROUP_CLS, GROUP_STYLE, GroupNote } from "@/components/manage/ManageSection";
import { TimePicker } from "@/components/ui/DatePicker";
import { createReminderList, deleteReminderList, fetchReminderLists, renameReminderList, type ReminderList } from "@/lib/supabase/personalReminders";
import { buildDemoReminderLists } from "@/lib/demoPersonalReminders";
import { FormGroup } from "@/components/ui/FormGroup";
import { usePreferences } from "@/lib/usePreferences";
import { EditorField } from "@/components/manage/ItemSection";

/** Reminder lists (the "To Do" / "To Buy" buckets on Log → Reminders) —
 * created, renamed and deleted here; on Agenda a list is just a filter chip
 * itself, so that tab stays a plain list switcher. Deleting a list drops
 * its tasks back to the default "Reminders" bucket (DB `on delete set
 * null`), it never removes them. */
export function ReminderListsCard({ isDemoData, searchQuery }: { isDemoData: boolean; searchQuery: string }) {
  const [lists, setLists] = useState<ReminderList[]>(() => (isDemoData ? buildDemoReminderLists() : []));
  const [loading, setLoading] = useState(!isDemoData);
  const [newName, setNewName] = useState("");

  useEffect(() => {
    if (isDemoData) return;
    let cancelled = false;
    fetchReminderLists()
      .then((rows) => !cancelled && setLists(rows))
      .catch((err) => console.error("fetchReminderLists failed", err))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [isDemoData]);

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    setNewName("");
    if (isDemoData) {
      setLists((prev) => [...prev, { id: `demo-list-${Date.now()}`, name, sortOrder: prev.length, icon: null, color: null }]);
      return;
    }
    try {
      const created = await createReminderList(name, lists.length);
      setLists((prev) => [...prev, created]);
    } catch (err) {
      console.error("createReminderList failed", err);
    }
  }

  async function handleRename(id: string, name: string) {
    const next = name.trim();
    if (!next) return;
    const current = lists.find((l) => l.id === id);
    setLists((prev) => prev.map((l) => (l.id === id ? { ...l, name: next } : l)));
    if (!isDemoData && current) await renameReminderList(current, { name: next }).catch((err) => console.error("renameReminderList failed", err));
  }

  async function handleAppearance(id: string, patch: { icon?: string | null; color?: string | null }) {
    const current = lists.find((l) => l.id === id);
    setLists((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
    if (!isDemoData && current) await renameReminderList(current, patch).catch((err) => console.error("renameReminderList failed", err));
  }

  async function handleDelete(id: string) {
    setLists((prev) => prev.filter((l) => l.id !== id));
    if (!isDemoData) await deleteReminderList(id).catch((err) => console.error("deleteReminderList failed", err));
  }

  const { prefs, update: updatePrefs } = usePreferences();
  const defaultTime = prefs.defaultTime ?? null;

  const query = searchQuery.trim().toLowerCase();
  const isSearching = query.length > 0;
  const byName = lists.slice().sort((a, b) => a.name.localeCompare(b.name));
  // Your own order (drag ≡), shared with every screen that shows these lists.
  const listOrder = useManageOrder("reminderLists", byName.map((l) => l.id));
  const listById = new Map(lists.map((l) => [l.id, l]));
  const visibleLists = listOrder.order
    .map((id) => listById.get(id))
    .filter((l): l is (typeof lists)[number] => !!l && (!isSearching || l.name.toLowerCase().includes(query)));
  if (isSearching && visibleLists.length === 0) return null;

  return (
    <CollapsibleManageCard
      title="Reminder lists"
      subtitle={loading ? undefined : `${lists.length} list${lists.length === 1 ? "" : "s"}`}
      forceOpen={isSearching}
      bare
    >
      <FormGroup footer="Where a new reminder or date picks up a time before you choose one.">
        <EditorField label="New dates start at">
          <TimePicker
            value={defaultTime ?? ""}
            onChange={(t) => updatePrefs({ defaultTime: t || null })}
            optional
            placeholder="Next hour"
            title="Default time"
          />
        </EditorField>
      </FormGroup>

      {loading ? (
        <ListSkeleton rows={3} />
      ) : (
        <ul className={GROUP_CLS} style={GROUP_STYLE}>
          {!isSearching && lists.length === 0 && (
            <li className="px-3.5 py-3 text-sm" style={{ color: "var(--text-muted)" }}>
              No custom lists yet — everything sits in the default &ldquo;Reminders&rdquo; list.
            </li>
          )}
          {visibleLists.map((l) => (
            <ManageRow
              key={l.id}
              name={l.name}
              maxLength={40}
              rowRef={listOrder.rowRef(l.id)}
              lifted={listOrder.dragging === l.id}
              trailing={isSearching ? undefined : <ReorderGrip drag={listOrder} id={l.id} label={l.name} />}
              appearance={{
                icon: l.icon,
                color: l.color,
                accent: customColorValue(l.color) ?? "var(--series-berry)",
                onIconChange: (icon) => void handleAppearance(l.id, { icon }),
                onColorChange: (color) => void handleAppearance(l.id, { color }),
              }}
              onRename={(next) => void handleRename(l.id, next)}
              onDelete={() => void handleDelete(l.id)}
            />
          ))}
          {!isSearching && <AddRow value={newName} onChange={setNewName} onSubmit={handleAdd} placeholder="New list name" maxLength={40} label="Add list" />}
        </ul>
      )}
      <GroupNote>Deleting a list moves its reminders to &ldquo;Reminders&rdquo;.</GroupNote>
    </CollapsibleManageCard>
  );
}
