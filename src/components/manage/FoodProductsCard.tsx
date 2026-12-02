"use client";

import { useMemo, useState, type FormEvent } from "react";
import { ChevronIcon, CloseIcon } from "@/components/ui/icons";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { CollapsibleManageCard, SheetAddRow, GROUP_CLS, GROUP_STYLE, GroupNote } from "@/components/manage/ManageSection";
import { type ManageableItem } from "@/lib/useItemActions";
import { FormGroup } from "@/components/ui/FormGroup";
import { FormShell } from "@/components/ui/FormShell";
import { Field } from "@/components/ui/Field";
import { ROW_STYLE, ROW_TEXT_CLS } from "@/components/ui/formField";
import { ComboBox } from "@/components/doctors/shared";
import { useFoodProducts } from "@/lib/useFoodProducts";
import type { FoodProduct, FoodProductPatch } from "@/lib/supabase/foodProducts";

export function FoodProductsCard({
  searchQuery,
  foodItems,
  onResolveIngredient,
}: {
  searchQuery: string;
  foodItems: ManageableItem[];
  onResolveIngredient: (name: string) => Promise<string>;
}) {
  const products = useFoodProducts();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const query = searchQuery.trim().toLowerCase();
  const isSearching = query.length > 0;

  const shown = products.data.filter((p) => !isSearching || p.name.toLowerCase().includes(query) || (p.brand ?? "").toLowerCase().includes(query));
  if (isSearching && shown.length === 0) return null;

  const editing = products.data.find((p) => p.id === editingId) ?? null;

  async function save(product: FoodProduct | null, input: { name: string; brand: string | null; ingredientItemIds: string[] }) {
    if (!product) {
      await products.create(input);
      return;
    }
    const patch: FoodProductPatch = {};
    if (input.name !== product.name) patch.name = input.name;
    if (input.brand !== product.brand) patch.brand = input.brand;
    if (input.ingredientItemIds.join() !== product.ingredientItemIds.join()) patch.ingredientItemIds = input.ingredientItemIds;
    if (Object.keys(patch).length > 0) await products.edit(product.id, patch);
  }

  return (
    <CollapsibleManageCard
      title="Food products"
      subtitle={`${products.data.length} ${products.data.length === 1 ? "product" : "products"}`}
      forceOpen={isSearching}
      bare
    >
      <ul className={GROUP_CLS} style={GROUP_STYLE}>
        {shown.map((product) => (
          <li key={product.id}>
            <button type="button" onClick={() => setEditingId(product.id)} className="flex min-h-11 w-full items-center gap-3 px-3.5 py-1 text-left">
              <span className="min-w-0 flex-1">
                <span className="text-sm" style={{ color: "var(--text-primary)" }}>
                  {product.name}
                </span>
                {product.brand && (
                  <span className="ml-2 text-xs" style={{ color: "var(--text-muted)" }}>
                    {product.brand}
                  </span>
                )}
              </span>
              <span className="shrink-0 text-sm tabular-nums" style={{ color: "var(--text-muted)" }}>
                {product.ingredientItemIds.length} ingredient{product.ingredientItemIds.length === 1 ? "" : "s"}
              </span>
              <span className="shrink-0" style={{ color: "var(--text-muted)" }}>
                <ChevronIcon dir="right" size={14} />
              </span>
            </button>
          </li>
        ))}
        {!isSearching && <SheetAddRow label="Add product" onClick={() => setAdding(true)} />}
      </ul>
      <GroupNote>Logging a product logs all its ingredients at once.</GroupNote>

      {(adding || editing) && (
        <ProductSheet
          key={editing?.id ?? "new"}
          product={adding ? null : editing}
          foodItems={foodItems}
          onResolveIngredient={onResolveIngredient}
          onSave={(input) => save(adding ? null : editing, input)}
          onDelete={async () => {
            if (editing) await products.remove(editing.id);
          }}
          onClose={() => {
            setAdding(false);
            setEditingId(null);
          }}
        />
      )}
    </CollapsibleManageCard>
  );
}

function ProductSheet({
  product,
  foodItems,
  onResolveIngredient,
  onSave,
  onDelete,
  onClose,
}: {
  product: FoodProduct | null;
  foodItems: ManageableItem[];
  onResolveIngredient: (name: string) => Promise<string>;
  onSave: (input: { name: string; brand: string | null; ingredientItemIds: string[] }) => Promise<void>;
  onDelete: () => Promise<void>;
  onClose: () => void;
}) {
  const accent = "var(--ui-accent)";
  const nameById = useMemo(() => new Map(foodItems.map((i) => [i.itemIdentity, i.item])), [foodItems]);
  const [name, setName] = useState(product?.name ?? "");
  const [brand, setBrand] = useState(product?.brand ?? "");
  // A typed ingredient that isn't a food yet has no id; it's created on save.
  const [ingredients, setIngredients] = useState<{ id: string | null; name: string }[]>(
    () => product?.ingredientItemIds.map((id) => ({ id, name: nameById.get(id) ?? "Unknown item" })) ?? [],
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  function addIngredient(raw: string) {
    const trimmed = raw.trim();
    if (!trimmed || ingredients.some((i) => i.name.toLowerCase() === trimmed.toLowerCase())) return;
    const known = foodItems.find((i) => i.item.toLowerCase() === trimmed.toLowerCase());
    setIngredients((prev) => [...prev, { id: known?.itemIdentity ?? null, name: known?.item ?? trimmed }]);
  }

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      onClose();
    } catch (err) {
      console.error("food product save failed", err);
      setError("Couldn't save that — try again in a moment.");
      setBusy(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || busy) return;
    void run(async () => {
      const ids: string[] = [];
      for (const i of ingredients) {
        const id = i.id ?? (await onResolveIngredient(i.name));
        if (!ids.includes(id)) ids.push(id);
      }
      await onSave({ name: name.trim(), brand: brand.trim() || null, ingredientItemIds: ids });
    });
  }

  return (
    <FormShell title={product ? "Edit product" : "New product"} onSubmit={handleSubmit} onCancel={onClose} submitLabel={product ? "Done" : "Add"} submitDisabled={!name.trim() || busy} busy={busy}>
      <div className="flex flex-col gap-4">
        <FormGroup>
          <Field label="Name">
            <input autoFocus={!product} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Green smoothie" maxLength={120} className={ROW_TEXT_CLS} style={ROW_STYLE} />
          </Field>
          <Field label="Brand">
            <input value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="Optional" maxLength={120} className={ROW_TEXT_CLS} style={ROW_STYLE} />
          </Field>
        </FormGroup>
        <FormGroup title="Ingredients">
          {ingredients.map((i) => (
            <div key={i.id ?? i.name} className="flex min-h-11 items-center gap-3 px-3.5 py-2">
              <span className="min-w-0 flex-1 text-sm" style={{ color: "var(--text-primary)" }}>
                {i.name}
              </span>
              <button
                type="button"
                onClick={() => setIngredients((prev) => prev.filter((x) => x !== i))}
                aria-label={`Remove ${i.name}`}
                className="tap-target flex h-7 w-7 shrink-0 items-center justify-center"
                style={{ color: "var(--text-muted)" }}
              >
                <CloseIcon size={13} />
              </button>
            </div>
          ))}
          <div className="px-3.5 py-2">
            <ComboBox value="" onChange={addIngredient} options={foodItems.map((i) => i.item)} placeholder="Add an ingredient…" accent={accent} />
          </div>
        </FormGroup>
        {error && (
          <p className="px-3.5 text-sm" style={{ color: "var(--status-critical)" }}>
            {error}
          </p>
        )}
        {product && (
          <FormGroup>
            <button
              type="button"
              onClick={() => setConfirming(true)}
              disabled={busy}
              className="flex min-h-11 w-full items-center justify-center text-sm disabled:opacity-40"
              style={{ color: "var(--status-critical)" }}
            >
              Delete product
            </button>
          </FormGroup>
        )}
      </div>
      {confirming && product && (
        <ConfirmDialog
          title={`Delete ${product.name}?`}
          message="This can't be undone."
          confirmLabel="Delete"
          destructive
          onConfirm={() => {
            setConfirming(false);
            void run(onDelete);
          }}
          onClose={() => setConfirming(false)}
        />
      )}
    </FormShell>
  );
}
