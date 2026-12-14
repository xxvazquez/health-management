"use client";

import { DuplicateItemDialog } from "@/components/ui/DuplicateItemDialog";
import { Field } from "@/components/ui/Field";
import { FormGroup } from "@/components/ui/FormGroup";
import { FormShell } from "@/components/ui/FormShell";
import { RowMenu } from "@/components/ui/RowMenu";
import { ROW_STYLE, ROW_TEXT_CLS } from "@/components/ui/formField";
import { PlusIcon } from "@/components/ui/icons";
import { ProductForm } from "@/components/log/ProductForm";
import { ADD_ITEM_KEYS, type AddItemFlow, type AddItemTab } from "@/components/log/useAddItem";
import { TYPE_ACCENT } from "@/taxonomy/categories";

const ADD_ROW_CLS = "flex min-h-11 w-full items-center gap-2 px-3.5 text-left text-sm font-medium";

/** The rows offering to add an untracked searched name — on Food also as a
 * product, a named bundle of ingredients that logs them all at once. */
export function AddFromSearchRow({ flow, readOnly }: { flow: AddItemFlow; readOnly: boolean }) {
  if (!flow.offer) return null;
  return (
    <div className="inset-rows flex flex-col grouped-card" style={{ color: "var(--ui-accent)" }}>
      <button type="button" onClick={flow.startItem} className={ADD_ROW_CLS}>
        <PlusIcon size={13} />
        <span className="min-w-0 truncate">{readOnly ? `Sign in to add “${flow.query}”` : `Add “${flow.query}”`}</span>
      </button>
      {flow.offerProduct && (
        <button type="button" onClick={flow.startProduct} className={ADD_ROW_CLS}>
          <PlusIcon size={13} />
          <span className="min-w-0 truncate">Add “{flow.query}” as a product with ingredients</span>
        </button>
      )}
    </div>
  );
}

/** The new item and new product sheets, and the alert when a name already exists. */
export function AddItemSheets({
  flow,
  tab,
  meal,
  isPending,
}: {
  flow: AddItemFlow;
  tab: AddItemTab;
  /** The meal a countable item is logged under. */
  meal: string;
  isPending: (key: string) => boolean;
}) {
  const accent = TYPE_ACCENT[tab.type];
  const forMeal = tab.countable ? ` for ${meal}` : "";
  return (
    <>
      {flow.addingProduct && (
        <ProductForm
          initialName={flow.name}
          knownFoods={flow.knownFoods}
          accent={TYPE_ACCENT.food}
          busy={isPending(ADD_ITEM_KEYS.product)}
          onSubmit={(draft) => void flow.submitProduct(draft)}
          onCancel={flow.cancelProduct}
        />
      )}

      {flow.addingItem && (
        <FormShell
          title={`New ${tab.singular}`}
          onSubmit={(e) => {
            e.preventDefault();
            void flow.submitItem();
          }}
          onCancel={flow.cancelItem}
          submitLabel="Add"
          submitDisabled={!flow.name.trim()}
          busy={isPending(ADD_ITEM_KEYS.item)}
          accent={accent}
        >
          <FormGroup
            footer={
              flow.needsCategory
                ? `Adds it and logs it${forMeal}.`
                : flow.name.trim()
                  ? `Already recognized — it'll file under its usual category and be logged${forMeal}.`
                  : undefined
            }
          >
            <Field label="Name">
              <input
                autoFocus
                type="text"
                value={flow.name}
                onChange={(e) => flow.setName(e.target.value)}
                placeholder={tab.placeholder}
                className={ROW_TEXT_CLS}
                style={ROW_STYLE}
              />
            </Field>
            {flow.needsCategory && (
              <Field label="Category" inline>
                <RowMenu
                  value={flow.category}
                  onChange={flow.setCategory}
                  ariaLabel="Category"
                  accent={accent}
                  options={flow.categoryNames.map((c) => ({ value: c, label: c }))}
                />
              </Field>
            )}
          </FormGroup>
        </FormShell>
      )}

      {flow.conflict && (
        <DuplicateItemDialog
          name={flow.conflict.rawName}
          isArchived={flow.conflict.isArchived}
          busy={isPending(ADD_ITEM_KEYS.unarchive)}
          onClose={flow.dismissConflict}
          onUnarchive={() => void flow.unarchiveConflict()}
        />
      )}
    </>
  );
}
