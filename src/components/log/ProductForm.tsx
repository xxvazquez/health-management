"use client";

import { Chip } from "@/components/ui/Chip";
import { useMemo, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { CloseIcon } from "@/components/ui/icons";
import { Field } from "@/components/ui/Field";
import { FormGroup } from "@/components/ui/FormGroup";
import { FormShell } from "@/components/ui/FormShell";
import { ROW_STYLE, ROW_TEXT_CLS } from "@/components/ui/formField";

export interface NewProductDraft {
  name: string;
  brand: string | null;
  /** Ingredient names, as typed or picked — the caller resolves each to a
   * food item, creating the ones that don't exist yet. */
  ingredients: string[];
}

const MAX_SUGGESTIONS = 6;

/** Log → Food: define a product (e.g. a protein shake) and its ingredients
 * in one go. Saving creates the product and logs every ingredient. */
export function ProductForm({
  initialName,
  knownFoods,
  accent,
  busy,
  onSubmit,
  onCancel,
}: {
  initialName: string;
  /** Every food name already tracked or in the catalog, offered as
   * suggestions while typing an ingredient. */
  knownFoods: string[];
  accent: string;
  busy: boolean;
  onSubmit: (draft: NewProductDraft) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initialName);
  const [brand, setBrand] = useState("");
  const [ingredients, setIngredients] = useState<string[]>([]);
  const [draft, setDraft] = useState("");

  const has = (n: string) => ingredients.some((i) => i.toLowerCase() === n.toLowerCase());
  const query = draft.trim().toLowerCase();
  const suggestions = useMemo(() => {
    if (!query) return [];
    const taken = new Set(ingredients.map((i) => i.toLowerCase()));
    return knownFoods.filter((f) => f.toLowerCase().includes(query) && !taken.has(f.toLowerCase())).slice(0, MAX_SUGGESTIONS);
  }, [query, knownFoods, ingredients]);

  function addIngredient(value: string) {
    const trimmed = value.trim();
    if (trimmed && !has(trimmed)) setIngredients((prev) => [...prev, trimmed]);
    setDraft("");
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    // A half-typed ingredient still counts when Save is pressed.
    const pending = draft.trim();
    const all = pending && !has(pending) ? [...ingredients, pending] : ingredients;
    if (!name.trim() || all.length === 0) return;
    onSubmit({ name: name.trim(), brand: brand.trim() || null, ingredients: all });
  }

  const canSave = name.trim().length > 0 && (ingredients.length > 0 || draft.trim().length > 0) && !busy;

  return (
    <FormShell title="New product" onSubmit={handleSubmit} onCancel={onCancel}>
      <FormGroup>
        <Field label="Name">
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={120} className={ROW_TEXT_CLS} style={ROW_STYLE} />
        </Field>
        <Field label={<>Brand <span style={{ color: "var(--text-muted)" }}>· optional</span></>}>
          <input value={brand} onChange={(e) => setBrand(e.target.value)} maxLength={120} placeholder="e.g. Maczfit" className={ROW_TEXT_CLS} style={ROW_STYLE} />
        </Field>
      </FormGroup>

      <FormGroup title="Ingredients" footer="Anything you haven't tracked yet is added to your foods automatically.">
        {ingredients.map((ing) => (
          <div key={ing} className="flex min-h-11 items-center gap-3 px-3.5 text-sm" style={{ color: "var(--text-primary)" }}>
            <span className="min-w-0 flex-1 truncate">{ing}</span>
            <button
              type="button"
              onClick={() => setIngredients((prev) => prev.filter((i) => i !== ing))}
              aria-label={`Remove ${ing}`}
              style={{ color: "var(--text-muted)" }}
            >
              <CloseIcon size={13} />
            </button>
          </div>
        ))}
        <div className="flex min-h-11 items-center gap-2 px-3.5">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addIngredient(draft);
              }
            }}
            placeholder="Type an ingredient, e.g. Banana"
            maxLength={120}
            className={`${ROW_TEXT_CLS} flex-1`}
            style={ROW_STYLE}
          />
          <button
            type="button"
            onClick={() => addIngredient(draft)}
            disabled={!draft.trim()}
            className="text-sm font-medium disabled:opacity-40"
            style={{ color: accent }}
          >
            Add
          </button>
        </div>
        {suggestions.length > 0 && (
          <div className="flex flex-wrap gap-1.5 px-3.5 py-2.5">
            {suggestions.map((s) => (
              <Chip key={s} onClick={() => addIngredient(s)}>
                + {s}
              </Chip>
            ))}
          </div>
        )}
      </FormGroup>

      <div className="flex items-center gap-3">
        <Button type="submit" size="lg" accent={accent} disabled={!canSave}>
          {busy ? "Saving…" : "Add & log"}
        </Button>
      </div>
    </FormShell>
  );
}
