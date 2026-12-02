"use client";

import { useContext, useEffect, useState, type FormEvent } from "react";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { ManageRow } from "@/components/ui/ManageRow";
import { ReorderGrip, useManageOrder } from "@/components/manage/Reorder";
import { customColorValue } from "@/components/ui/customIcons";
import { AddRow, CollapsibleManageCard, GROUP_CLS, GROUP_STYLE, GroupNote, ManageNavContext } from "@/components/manage/ManageSection";
import { createWishlistCategory, deleteWishlistCategory, fetchWishlist, updateWishlistCategory, type WishlistCategory } from "@/lib/supabase/wishlist";
import { buildDemoWishlist } from "@/lib/demoWishlist";

/** Wishlist lists (the categories on Notes → Wishlist) — name, icon and
 * colour are all edited here now; the Wishlist tab shows each list and its
 * links, with an "Edit in Settings" link. Deleting a list also deletes the
 * links inside it (DB cascade), so the confirm spells that out. */
export function WishlistListsCard({ isDemoData, searchQuery }: { isDemoData: boolean; searchQuery: string }) {
  const { linkedItem } = useContext(ManageNavContext);
  const [lists, setLists] = useState<WishlistCategory[]>(() => (isDemoData ? buildDemoWishlist() : []));
  const [loading, setLoading] = useState(!isDemoData);
  const [newName, setNewName] = useState("");

  useEffect(() => {
    if (isDemoData) return;
    let cancelled = false;
    fetchWishlist()
      .then((rows) => !cancelled && setLists(rows))
      .catch((err) => console.error("fetchWishlist failed", err))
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
      setLists((prev) => [
        ...prev,
        { id: `demo-wl-cat-${Date.now()}`, name, icon: null, color: null, createdAt: new Date().toISOString(), items: [] },
      ]);
      return;
    }
    try {
      const created = await createWishlistCategory(name);
      setLists((prev) => [...prev, created]);
    } catch (err) {
      console.error("createWishlistCategory failed", err);
    }
  }

  async function handlePatch(id: string, patch: { name?: string; icon?: string | null; color?: string | null }) {
    const current = lists.find((l) => l.id === id);
    if (!current) return;
    if (patch.name !== undefined && !patch.name.trim()) return;
    setLists((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
    if (!isDemoData) await updateWishlistCategory(current, patch).catch((err) => console.error("updateWishlistCategory failed", err));
  }

  async function handleDelete(id: string) {
    setLists((prev) => prev.filter((l) => l.id !== id));
    if (!isDemoData) await deleteWishlistCategory(id).catch((err) => console.error("deleteWishlistCategory failed", err));
  }

  const query = searchQuery.trim().toLowerCase();
  const isSearching = query.length > 0;
  const byName = lists.slice().sort((a, b) => a.name.localeCompare(b.name));
  // Your own order (drag ≡), shared with every screen that shows these lists.
  const listOrder = useManageOrder("wishlistLists", byName.map((l) => l.id));
  const listById = new Map(lists.map((l) => [l.id, l]));
  const visibleLists = listOrder.order
    .map((id) => listById.get(id))
    .filter((l): l is (typeof lists)[number] => !!l && (!isSearching || l.name.toLowerCase().includes(query)));
  if (isSearching && visibleLists.length === 0) return null;

  return (
    <CollapsibleManageCard
      title="Wishlist lists"
      subtitle={loading ? undefined : `${lists.length} list${lists.length === 1 ? "" : "s"}`}
      forceOpen={isSearching}
      bare
    >
      {loading ? (
        <ListSkeleton rows={3} />
      ) : (
        <ul className={GROUP_CLS} style={GROUP_STYLE}>
          {!isSearching && lists.length === 0 && (
            <li className="px-3.5 py-3 text-sm" style={{ color: "var(--text-muted)" }}>
              No lists yet.
            </li>
          )}
          {visibleLists.map((l) => (
            <ManageRow
              key={l.id}
              name={l.name}
              maxLength={40}
              defaultOpen={l.id === linkedItem}
              rowRef={listOrder.rowRef(l.id)}
              lifted={listOrder.dragging === l.id}
              trailing={isSearching ? undefined : <ReorderGrip drag={listOrder} id={l.id} label={l.name} />}
              appearance={{
                icon: l.icon,
                color: l.color,
                accent: customColorValue(l.color) ?? "var(--series-2)",
                onIconChange: (icon) => void handlePatch(l.id, { icon }),
                onColorChange: (color) => void handlePatch(l.id, { color }),
              }}
              onRename={(next) => void handlePatch(l.id, { name: next })}
              onDelete={() => void handleDelete(l.id)}
            />
          ))}
          {!isSearching && <AddRow value={newName} onChange={setNewName} onSubmit={handleAdd} placeholder="New list name" maxLength={40} label="Add list" />}
        </ul>
      )}
      <GroupNote>Deleting a list also deletes its links.</GroupNote>
    </CollapsibleManageCard>
  );
}
