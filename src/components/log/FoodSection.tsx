"use client";

import type { CSSProperties, ReactNode } from "react";
import { TapRow } from "@/components/log/TapRow";
import { CategoryBrowser, ItemList } from "@/components/log/CategoryBrowser";
import type { TrackerGroup } from "@/components/log/TrackerList";
import { SectionHeader } from "@/components/ui/ListSection";
import { CHIP_CLS, CHIP_SM_CLS, chipStyle } from "@/components/ui/Chip";
import { ChevronIcon, CloseIcon } from "@/components/ui/icons";
import { CustomIcon } from "@/components/ui/customIcons";
import { keepFieldFocus } from "@/components/ui/SearchField";
import { Sheet } from "@/components/ui/Sheet";
import { FormGroup } from "@/components/ui/FormGroup";
import { RowMenu } from "@/components/ui/RowMenu";
import { DatePicker } from "@/components/ui/DatePicker";
import { Button } from "@/components/ui/Button";
import { useOverflowFade } from "@/lib/useOverflowFade";
import { fitColumnWidth } from "@/lib/fitColumnWidth";
import type { LogCandidate } from "@/lib/logCandidates";
import type { FoodProduct } from "@/lib/supabase/foodProducts";
import { normalizeName } from "@/taxonomy/normalizeName";
import { TYPE_ACCENT } from "@/taxonomy/categories";

/** The Food category rail's first tab — what's logged most at this meal. */
const USUAL_TAB = "__usual__";
const ACCENT = TYPE_ACCENT.food;

export interface SeasonalPicks {
  /** Short month name for the "In season · Oct" header. */
  month: string;
  /** This month's produce, already sorted for display. */
  picks: { item: string; weeksSinceLastEaten: number | null }[];
  /** Produce hidden for this month, offered back under "N hidden". */
  hidden: string[];
  /** The food category logged least over the last 7 days. */
  priority: { category: string; countThisWeek: number } | null;
  hiddenOpen: boolean;
  onToggleHidden: () => void;
  /** Whether a pick is already logged at the selected meal. */
  isLogged: (item: string) => boolean;
  onLog: (item: string) => void;
  onHide: (item: string) => void;
  onUnhide: (item: string) => void;
}

export interface FoodSectionProps {
  /** The day's food items, grouped by category in display order. */
  groups: TrackerGroup[];
  /** The foods logged most at this meal, for the Usual tab (shown from 3). */
  frequentFoods: LogCandidate[];
  meal: string;
  /** A search is active: every match shows in the grouped cards. */
  searching: boolean;
  /** The category open in the browser; the first one when unset or gone. */
  activeCategory: string;
  onSelectCategory: (category: string) => void;
  categoryIcon: (category: string) => ReactNode;
  /** The grouped category cards shared with the other tabs, used while searching. */
  renderCards: (groups: TrackerGroup[], renderItem: (c: LogCandidate) => ReactNode) => ReactNode;
  /** How many times a food is logged at the selected meal. */
  loggedCount: (c: LogCandidate) => number;
  isPending: (key: string) => boolean;
  /** Signed out: the logged chips show without their Save/Copy actions. */
  readOnly: boolean;
  onTapFood: (c: LogCandidate) => void;
  onSaveAsRecipe: (itemIds: string[]) => void;
  onCopyMeal: () => void;
  recipeCount: number;
  onOpenRecipes: () => void;
  /** Products matching the search (all of them with no search). */
  products: FoodProduct[];
  onLogProduct: (product: FoodProduct) => void;
  /** Search's "Add …" rows, placed between the products and the list. */
  addRow?: ReactNode;
  seasonal: SeasonalPicks;
}

/** Log's Food tab: products, the meal's logged chips and the foods by
 * category, with Usual (frequent foods, Recipes, seasonal picks) first. */
export function FoodSection({
  groups,
  frequentFoods,
  meal,
  searching,
  activeCategory,
  onSelectCategory,
  categoryIcon,
  renderCards,
  loggedCount,
  isPending,
  readOnly,
  onTapFood,
  onSaveAsRecipe,
  onCopyMeal,
  recipeCount,
  onOpenRecipes,
  products,
  onLogProduct,
  addRow,
  seasonal,
}: FoodSectionProps) {
  const productsRef = useOverflowFade<HTMLDivElement>();
  const loggedMealRef = useOverflowFade<HTMLDivElement>();

  function renderFood(c: LogCandidate) {
    return <TapRow key={c.key} name={c.item} accent={ACCENT} mark={loggedCount(c) > 0 && "✓"} onTap={() => onTapFood(c)} busy={isPending(c.key)} />;
  }

  function loggedIn(items: LogCandidate[]) {
    return items.filter((c) => loggedCount(c) > 0).length;
  }

  /** What's already logged for the selected meal, as removable chips above
   * the browser — so the meal so far is readable at a glance, whichever
   * category is open. */
  function renderLoggedForMeal() {
    const seen = new Set<string>();
    const logged = groups
      .flatMap((g) => g.items)
      .filter((c) => loggedCount(c) > 0 && !seen.has(c.key) && seen.add(c.key))
      .sort((x, y) => x.item.localeCompare(y.item));
    // Always rendered, so the first food logged fills the row in place
    // instead of pushing the list down. The chips scroll sideways on a phone
    // (wrapping on desktop), so a long meal never pushes it down either.
    return (
      <div className="flex flex-col gap-1">
        <div className="flex min-h-8 items-center justify-between gap-3 px-0.5">
          <SectionHeader as="span">{logged.length > 0 ? `${meal} · ${logged.length}` : meal}</SectionHeader>
          {!readOnly && logged.length > 0 && (
            <span className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => onSaveAsRecipe(logged.map((c) => c.itemIdentity))}
                aria-haspopup="dialog"
                className="hit-slop text-sm font-medium whitespace-nowrap"
                style={{ color: ACCENT }}
              >
                Save as recipe
              </button>
              <button type="button" onClick={onCopyMeal} aria-haspopup="dialog" className="hit-slop text-sm font-medium whitespace-nowrap" style={{ color: ACCENT }}>
                Copy to…
              </button>
            </span>
          )}
        </div>
        {logged.length > 0 ? (
          <div ref={loggedMealRef} className="no-scrollbar fade-x -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 lg:flex-wrap lg:overflow-visible">
            {logged.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => onTapFood(c)}
                disabled={isPending(c.key)}
                aria-label={`Remove ${c.item} from ${meal}`}
                className={`${CHIP_SM_CLS} shrink-0 whitespace-nowrap`}
                style={chipStyle(true, ACCENT)}
              >
                {c.item}
                <CloseIcon size={10} />
              </button>
            ))}
          </div>
        ) : (
          <p className="flex min-h-9 items-center px-0.5 pb-1 text-sm" style={{ color: "var(--text-muted)" }}>
            Nothing logged yet
          </p>
        )}
      </div>
    );
  }

  // Tapping a pick logs it for the chosen meal; the × hides it for the rest of the month.
  const hasSeasonalPicks = seasonal.picks.length > 0 || seasonal.hidden.length > 0;
  const seasonalPanel = (
    <div className="flex flex-col gap-2">
      {seasonal.picks.length > 0 && (
        <div
          className="inset-rows grouped-card text-sm [--row-inset:3.375rem] lg:grid lg:grid-cols-[repeat(auto-fill,minmax(min(var(--col-w),100%),1fr))] lg:gap-x-3 lg:p-1.5 lg:[&>*::before]:hidden"
          style={{ "--col-w": fitColumnWidth(seasonal.picks.map((p) => p.item), "7rem", 12) } as CSSProperties}
        >
          {seasonal.picks.map((pick) => (
            <div key={pick.item} className="flex items-center lg:rounded-lg">
              <div className="min-w-0 flex-1">
                <TapRow
                  name={
                    <>
                      {pick.item}{" "}
                      <span className="text-xs whitespace-nowrap" style={{ color: "var(--text-muted)" }}>
                        {pick.weeksSinceLastEaten === null ? "never" : pick.weeksSinceLastEaten === 0 ? "this week" : `${pick.weeksSinceLastEaten}w ago`}
                      </span>
                    </>
                  }
                  label={pick.item}
                  accent={ACCENT}
                  mark={seasonal.isLogged(pick.item) && "✓"}
                  onTap={() => seasonal.onLog(pick.item)}
                  busy={isPending(`seasonal:${normalizeName(pick.item)}`)}
                />
              </div>
              <button
                type="button"
                onClick={() => seasonal.onHide(pick.item)}
                aria-label={`Don't show ${pick.item} in seasonal picks`}
                title="Don't show this again"
                className="tap-target mr-2 shrink-0 rounded p-1 transition-colors hover:bg-[var(--page-plane)]"
                style={{ color: "var(--text-muted)" }}
              >
                <CloseIcon size={10} />
              </button>
            </div>
          ))}
        </div>
      )}
      {seasonal.priority && (
        <p className="px-0.5 text-xs" style={{ color: "var(--text-secondary)" }}>
          This week&apos;s priority: <strong style={{ color: "var(--text-primary)" }}>{seasonal.priority.category}</strong> — logged{" "}
          {seasonal.priority.countThisWeek} time{seasonal.priority.countThisWeek === 1 ? "" : "s"} so far.
        </p>
      )}
      {seasonal.hidden.length > 0 && (
        <div className="px-0.5">
          <button type="button" onClick={seasonal.onToggleHidden} className="text-xs font-medium" style={{ color: "var(--ui-accent)" }}>
            {seasonal.hidden.length} hidden
          </button>
          {seasonal.hiddenOpen && (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {seasonal.hidden.map((item) => (
                <button key={item} type="button" onClick={() => seasonal.onUnhide(item)} className={`${CHIP_CLS} whitespace-nowrap`} style={chipStyle(false)}>
                  {item} <span style={{ color: "var(--text-muted)" }}>· show again</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );

  function renderByCategory() {
    if (groups.length === 0) return null;
    // Usual also holds the month's seasonal picks, so it shows whenever either has something.
    const usual = frequentFoods.length >= 3 || hasSeasonalPicks ? { category: USUAL_TAB, items: frequentFoods.length >= 3 ? frequentFoods : [] } : null;
    const tabs = usual ? [usual, ...groups] : groups;
    const active = tabs.find((g) => g.category === activeCategory) ?? tabs[0];
    return (
      <div className="flex flex-col gap-3">
        {renderLoggedForMeal()}
        <CategoryBrowser
          ariaLabel="Food category"
          accent={ACCENT}
          tabs={tabs.map((g) => ({
            id: g.category,
            label: g === usual ? "Usual" : g.category,
            icon: g === usual ? <CustomIcon icon="star" size={14} /> : categoryIcon(g.category),
            logged: loggedIn(g.items),
          }))}
          activeId={active.category}
          onSelect={onSelectCategory}
          body={
            active === usual ? (
              <div className="flex flex-col gap-4">
                {usual.items.length > 0 && <ItemList items={usual.items} renderItem={renderFood} ranked />}
                <button
                  type="button"
                  onClick={onOpenRecipes}
                  aria-haspopup="dialog"
                  className="flex min-h-11 w-full items-center gap-3 grouped-card px-3.5 text-left text-sm"
                  style={{ color: "var(--text-primary)" }}
                >
                  <span style={{ color: ACCENT }}>
                    <CustomIcon icon="book" size={16} />
                  </span>
                  <span className="flex-1">Recipes</span>
                  <span style={{ color: "var(--text-secondary)" }}>{recipeCount || ""}</span>
                  <span style={{ color: "var(--text-muted)" }}>
                    <ChevronIcon dir="right" size={13} />
                  </span>
                </button>
                {hasSeasonalPicks && (
                  <section className="flex flex-col gap-1.5">
                    <SectionHeader className="px-3.5">In season · {seasonal.month}</SectionHeader>
                    {seasonalPanel}
                  </section>
                )}
              </div>
            ) : (
              <ItemList items={active.items} renderItem={renderFood} />
            )
          }
        />
      </div>
    );
  }

  return (
    <>
      {products.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <SectionHeader as="p" className="px-0.5">
            Products
          </SectionHeader>
          <div ref={productsRef} className="no-scrollbar fade-x -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            {products.map((p) => (
              <button
                key={p.id}
                type="button"
                onMouseDown={keepFieldFocus}
                onClick={() => onLogProduct(p)}
                disabled={isPending(`product:${p.id}`)}
                className={`${CHIP_SM_CLS} shrink-0 whitespace-nowrap`}
                style={chipStyle(false)}
              >
                {p.name}
                {p.brand && <span style={{ color: "var(--text-muted)" }}>({p.brand})</span>}
              </button>
            ))}
          </div>
        </div>
      )}
      {addRow}
      {searching ? renderCards(groups, renderFood) : renderByCategory()}
    </>
  );
}

export interface CopyMealSheetProps {
  /** The meal and day being copied from. */
  meal: string;
  date: string;
  today: string;
  target: { meal: string; date: string };
  meals: readonly string[];
  busy: boolean;
  onChangeTarget: (target: { meal: string; date: string }) => void;
  onConfirm: (target: { meal: string; date: string }) => void;
  onClose: () => void;
}

/** "Copy to…": re-logs the selected meal's foods under another meal or day. */
export function CopyMealSheet({ meal, date, today, target, meals, busy, onChangeTarget, onConfirm, onClose }: CopyMealSheetProps) {
  return (
    <Sheet title={`Copy ${meal.toLowerCase()}`} titleId="copy-meal-title" onClose={onClose}>
      <div className="flex flex-col gap-3">
        <FormGroup footer="Anything already logged there is skipped.">
          <div className="flex min-h-11 items-center justify-between gap-3 px-3.5">
            <span className="text-sm" style={{ color: "var(--text-primary)" }}>
              Meal
            </span>
            <RowMenu
              value={target.meal}
              onChange={(v) => onChangeTarget({ ...target, meal: v })}
              ariaLabel="Copy to meal"
              accent={ACCENT}
              options={meals.map((m) => ({ value: m, label: m }))}
            />
          </div>
          <div className="flex min-h-11 items-center justify-between gap-3 px-3.5">
            <span className="text-sm" style={{ color: "var(--text-primary)" }}>
              Day
            </span>
            <DatePicker value={target.date} onChange={(d) => onChangeTarget({ ...target, date: d })} max={today} ariaLabel="Copy to day" title="Day" />
          </div>
        </FormGroup>
        <Button
          type="button"
          size="lg"
          accent={ACCENT}
          disabled={busy || (target.meal === meal && target.date === date)}
          onClick={() => onConfirm(target)}
        >
          Copy to {target.meal}
        </Button>
      </div>
    </Sheet>
  );
}
