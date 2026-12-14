// @vitest-environment jsdom
import { useState, type ReactNode } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { TrackerList, type TrackerGroup, type TrackerListProps } from "./TrackerList";
import { useTapCycle } from "@/lib/useTapCycle";
import type { LogCandidate } from "@/lib/logCandidates";
import type { ItemType } from "@/taxonomy/categories";

vi.mock("@/taxonomy/inputKinds", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/taxonomy/inputKinds")>();
  return {
    ...actual,
    INPUT_KIND: { ...actual.INPUT_KIND, "QA weigh-in": "duration" },
    DURATION_DEFAULT_MINUTES: { ...actual.DURATION_DEFAULT_MINUTES, "QA weigh-in": 30 },
  };
});

beforeAll(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} }));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function candidate(item: string, itemType: ItemType, category: string, itemIdentity = `id-${item}`): LogCandidate {
  return { key: itemIdentity || `catalog:${item}`, item, itemType, category, itemIdentity, count: 0 };
}

/** Stand-in for the page's shared category cards: one list per group. */
function renderCards(groups: TrackerGroup[], renderItem: (c: LogCandidate) => ReactNode) {
  if (groups.length === 0) return null;
  return (
    <div data-testid="cards">
      {groups.map((g) => (
        <section key={g.category} aria-label={g.category}>
          {g.items.map((c) => renderItem(c))}
        </section>
      ))}
    </div>
  );
}

function setup(overrides: Partial<TrackerListProps> = {}) {
  const props: TrackerListProps = {
    type: "habit",
    label: "Habits",
    accent: "red",
    groups: [],
    searching: false,
    activeCategory: undefined,
    onSelectCategory: vi.fn(),
    categoryIcon: () => null,
    renderCards: vi.fn(renderCards),
    loggedCount: () => 0,
    symptomLevel: () => null,
    doseCount: () => null,
    measureValue: () => undefined,
    isPending: () => false,
    onToggle: vi.fn(),
    onCycleSymptom: vi.fn(),
    onCycleDose: vi.fn(),
    onSetBand: vi.fn(),
    onSetDuration: vi.fn(),
    ...overrides,
  };
  const view = render(<TrackerList {...props} />);
  return { props, ...view };
}

function rowNames(container: HTMLElement) {
  return within(container)
    .getAllByRole("button", { pressed: false })
    .concat(within(container).queryAllByRole("button", { pressed: true }))
    .map((b) => b.textContent);
}

describe("TrackerList", () => {
  it("renders nothing but its wrapper when there are no items", () => {
    const { container, props } = setup();
    expect(container.firstElementChild?.childElementCount).toBe(0);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByText("Measures")).toBeNull();
    expect(props.renderCards).toHaveBeenCalledWith([], expect.any(Function));
  });

  it("shows habits as toggles with a tick once logged", () => {
    const walk = candidate("Walk", "habit", "Daily");
    const read = candidate("Read", "habit", "Daily");
    const { props } = setup({ groups: [{ category: "Daily", items: [walk, read] }], loggedCount: (c) => (c.key === walk.key ? 1 : 0) });
    expect(screen.getByRole("button", { name: "Walk" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: "Read" }).getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(screen.getByRole("button", { name: "Read" }));
    expect(props.onToggle).toHaveBeenCalledWith(read);
  });

  it("disables a habit row while its write is pending", () => {
    const walk = candidate("Walk", "habit", "Daily");
    const { props } = setup({ groups: [{ category: "Daily", items: [walk] }], isPending: (key) => key === walk.key });
    const row = screen.getByRole("button", { name: "Walk" }) as HTMLButtonElement;
    expect(row.disabled).toBe(true);
    fireEvent.click(row);
    expect(props.onToggle).not.toHaveBeenCalled();
  });

  it("shows a symptom's intensity and cycles it on tap", () => {
    const bloating = candidate("Bloating", "outcome", "Digestive");
    const nausea = candidate("Nausea", "outcome", "Digestive");
    const { props } = setup({
      type: "outcome",
      label: "Symptoms",
      groups: [{ category: "Digestive", items: [bloating, nausea] }],
      symptomLevel: (id) => (id === bloating.itemIdentity ? 2 : null),
    });
    const logged = screen.getByRole("button", { name: "Bloating, intensity 2 of 3 — tap to change" });
    expect(logged.textContent).toContain("2");
    fireEvent.click(screen.getByRole("button", { name: "Mark Nausea" }));
    expect(props.onCycleSymptom).toHaveBeenCalledWith(nausea);
    expect(props.onToggle).not.toHaveBeenCalled();
  });

  it("shows supplement doses: a tick for one, the count from two", () => {
    const magnesium = candidate("Magnesium", "supplement", "Minerals");
    const zinc = candidate("Zinc", "supplement", "Minerals");
    const iron = candidate("Iron", "supplement", "Minerals");
    const { props } = setup({
      type: "supplement",
      label: "Supplements",
      groups: [{ category: "Minerals", items: [magnesium, zinc, iron] }],
      doseCount: (id) => ({ [magnesium.itemIdentity]: 1, [zinc.itemIdentity]: 3 })[id] ?? null,
    });
    const once = screen.getByRole("button", { name: "Magnesium, taken once — tap to change" });
    expect(once.textContent).toBe("Magnesium");
    expect(screen.getByRole("button", { name: "Zinc, taken 3 times — tap to change" }).textContent).toBe("3Zinc");
    fireEvent.click(screen.getByRole("button", { name: "Log Iron" }));
    expect(props.onCycleDose).toHaveBeenCalledWith(iron);
  });

  it("toggles a catalog-only supplement instead of counting doses", () => {
    const fresh = candidate("Omega 3", "supplement", "Oils", "");
    const { props } = setup({ type: "supplement", label: "Supplements", groups: [{ category: "Oils", items: [fresh] }] });
    fireEvent.click(screen.getByRole("button", { name: "Omega 3" }));
    expect(props.onToggle).toHaveBeenCalledWith(fresh);
    expect(props.onCycleDose).not.toHaveBeenCalled();
  });

  it("uses the shared cards for a single category, keeping the given order", () => {
    const items = [candidate("Walk", "habit", "Daily"), candidate("Floss", "habit", "Daily")];
    const { props } = setup({ groups: [{ category: "Daily", items }] });
    expect(props.renderCards).toHaveBeenCalledWith([{ category: "Daily", items }], expect.any(Function));
    expect(rowNames(screen.getByTestId("cards"))).toEqual(["Walk", "Floss"]);
    expect(screen.queryByRole("navigation")).toBeNull();
  });

  it("browses several categories one at a time, A–Z, with logged counts", () => {
    const daily = [candidate("Walk", "habit", "Daily"), candidate("Floss", "habit", "Daily")];
    const evening = [candidate("Stretch", "habit", "Evening"), candidate("Journal", "habit", "Evening")];
    const { props } = setup({
      groups: [
        { category: "Daily", items: daily },
        { category: "Evening", items: evening },
      ],
      loggedCount: (c) => (c.item === "Walk" || c.item === "Floss" ? 1 : 0),
    });
    expect(props.renderCards).not.toHaveBeenCalled();
    // A tab rail on a phone, a sidebar with logged counts from `lg` up.
    const [rail, sidebar] = screen.getAllByRole("navigation", { name: "Habits category" });
    expect(within(rail).getAllByRole("button").map((t) => t.textContent)).toEqual(["Daily", "Evening"]);
    const tabs = within(sidebar).getAllByRole("button");
    expect(tabs.map((t) => t.textContent)).toEqual(["DailyDaily2", "EveningEvening"]);
    expect(tabs[0].getAttribute("aria-current")).toBe("true");
    // The first category's rows, sorted A–Z.
    expect(screen.getAllByRole("button", { pressed: true }).map((b) => b.textContent)).toEqual(["Floss", "Walk"]);
    expect(screen.queryByRole("button", { name: "Stretch" })).toBeNull();
    fireEvent.click(tabs[1]);
    expect(props.onSelectCategory).toHaveBeenCalledWith("Evening");
  });

  it("opens the chosen category and falls back to the first when it's gone", () => {
    const groups = [
      { category: "Daily", items: [candidate("Walk", "habit", "Daily")] },
      { category: "Evening", items: [candidate("Stretch", "habit", "Evening")] },
    ];
    setup({ groups, activeCategory: "Evening" });
    expect(screen.getByRole("button", { name: "Stretch" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Walk" })).toBeNull();
    cleanup();
    setup({ groups, activeCategory: "Removed" });
    expect(screen.getByRole("button", { name: "Walk" })).toBeTruthy();
  });

  it("shows every category in the cards while searching", () => {
    const groups = [
      { category: "Daily", items: [candidate("Walk", "habit", "Daily")] },
      { category: "Evening", items: [candidate("Stretch", "habit", "Evening")] },
    ];
    const { props } = setup({ groups, searching: true });
    expect(props.renderCards).toHaveBeenCalledWith(groups, expect.any(Function));
    expect(screen.getByRole("button", { name: "Walk" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Stretch" })).toBeTruthy();
  });

  it("moves measures out of their category into a Measures card", () => {
    const sleep = candidate("Sleep", "habit", "Daily");
    const walk = candidate("Walk", "habit", "Daily");
    const { props } = setup({ groups: [{ category: "Daily", items: [sleep, walk] }] });
    expect(props.renderCards).toHaveBeenCalledWith([{ category: "Daily", items: [walk] }], expect.any(Function));
    expect(screen.getByText("Measures")).toBeTruthy();
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
  });

  it("drops a category left empty once its measures move out", () => {
    const sleep = candidate("Sleep", "habit", "Rest");
    const { props } = setup({ groups: [{ category: "Rest", items: [sleep] }] });
    expect(props.renderCards).toHaveBeenCalledWith([], expect.any(Function));
    expect(screen.getByText("Measures")).toBeTruthy();
  });

  it("sets a sleep band, and clears the active one on a second tap", () => {
    const sleep = candidate("Sleep", "habit", "Daily");
    const { props } = setup({ groups: [{ category: "Daily", items: [sleep] }], measureValue: () => 450 });
    const active = screen.getByRole("button", { name: "7–8h" });
    expect(active.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(active);
    expect(props.onSetBand).toHaveBeenLastCalledWith(sleep, 450, true);
    fireEvent.click(screen.getByRole("button", { name: "<5h" }));
    expect(props.onSetBand).toHaveBeenLastCalledWith(sleep, 270, false);
  });

  it("disables the bands while a band write is pending", () => {
    const sleep = candidate("Sleep", "habit", "Daily");
    const { props } = setup({ groups: [{ category: "Daily", items: [sleep] }], isPending: () => true });
    const band = screen.getByRole("button", { name: "6–7h" }) as HTMLButtonElement;
    expect(band.disabled).toBe(true);
    expect((band.closest("li") as HTMLElement).style.opacity).toBe("0.6");
    fireEvent.click(band);
    expect(props.onSetBand).not.toHaveBeenCalled();
  });

  it("steps a duration measure from its default", () => {
    const weighIn = candidate("QA weigh-in", "habit", "Daily");
    const { props } = setup({ groups: [{ category: "Daily", items: [weighIn] }] });
    fireEvent.click(screen.getByRole("button", { name: "Increase by 15m" }));
    expect(props.onSetDuration).toHaveBeenLastCalledWith(weighIn, 45);
    fireEvent.click(screen.getByRole("button", { name: "Increase by 1h" }));
    expect(props.onSetDuration).toHaveBeenLastCalledWith(weighIn, 90);
  });
});

/** The page's wiring: taps cycle through useTapCycle and save once they settle. */
function CycleHarness({ type, item, commit }: { type: "outcome" | "supplement"; item: LogCandidate; commit: (value: number | null | undefined) => void }) {
  const [saved, setSaved] = useState<Map<string, number | null>>(() => new Map());
  const taps = useTapCycle<LogCandidate>({
    commit: async (c) => {
      const settled = taps.target(c.itemIdentity);
      commit(settled);
      setSaved((prev) => new Map(prev).set(c.itemIdentity, settled ?? null));
      taps.settle(c.itemIdentity, settled);
    },
    isBusy: () => false,
  });
  const persisted = (id: string) => saved.get(id) ?? null;
  const value = (id: string) => taps.display(id, persisted(id));
  const cycle = (c: LogCandidate) => taps.cycle(c.itemIdentity, c, persisted(c.itemIdentity));
  return (
    <TrackerList
      type={type}
      label="Tracker"
      accent="red"
      groups={[{ category: "Only", items: [item] }]}
      searching={false}
      activeCategory={undefined}
      onSelectCategory={() => {}}
      categoryIcon={() => null}
      renderCards={renderCards}
      loggedCount={() => 0}
      symptomLevel={value}
      doseCount={value}
      measureValue={() => undefined}
      isPending={() => false}
      onToggle={() => {}}
      onCycleSymptom={cycle}
      onCycleDose={cycle}
      onSetBand={() => {}}
      onSetDuration={() => {}}
    />
  );
}

describe("TrackerList tap cycling", () => {
  it("cycles a symptom 1 → 2 → 3 → clear and saves the settled level once", () => {
    vi.useFakeTimers();
    const commit = vi.fn();
    render(<CycleHarness type="outcome" item={candidate("Headache", "outcome", "Pain")} commit={commit} />);
    const row = () => screen.getByRole("button", { name: /Headache/ });
    expect(row().getAttribute("aria-label")).toBe("Mark Headache");
    fireEvent.click(row());
    expect(row().getAttribute("aria-label")).toBe("Headache, intensity 1 of 3 — tap to change");
    fireEvent.click(row());
    fireEvent.click(row());
    expect(row().getAttribute("aria-label")).toBe("Headache, intensity 3 of 3 — tap to change");
    expect(row().textContent).toBe("3Headache");
    expect(commit).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(600));
    expect(commit).toHaveBeenCalledTimes(1);
    expect(commit).toHaveBeenCalledWith(3);
    expect(row().getAttribute("aria-label")).toBe("Headache, intensity 3 of 3 — tap to change");
    // The next tap carries on from the saved level.
    fireEvent.click(row());
    expect(row().getAttribute("aria-label")).toBe("Mark Headache");
  });

  it("clears a symptom on the tap past 3", () => {
    vi.useFakeTimers();
    const commit = vi.fn();
    render(<CycleHarness type="outcome" item={candidate("Headache", "outcome", "Pain")} commit={commit} />);
    const row = () => screen.getByRole("button", { name: /Headache/ });
    for (let i = 0; i < 4; i++) fireEvent.click(row());
    expect(row().getAttribute("aria-label")).toBe("Mark Headache");
    expect(row().getAttribute("aria-pressed")).toBe("false");
    act(() => vi.advanceTimersByTime(600));
    expect(commit).toHaveBeenCalledWith(null);
  });

  it("counts supplement doses up and back to none", () => {
    vi.useFakeTimers();
    const commit = vi.fn();
    render(<CycleHarness type="supplement" item={candidate("Vitamin D", "supplement", "Vitamins")} commit={commit} />);
    const row = () => screen.getByRole("button", { name: /Vitamin D/ });
    fireEvent.click(row());
    expect(row().getAttribute("aria-label")).toBe("Vitamin D, taken once — tap to change");
    fireEvent.click(row());
    expect(row().getAttribute("aria-label")).toBe("Vitamin D, taken 2 times — tap to change");
    expect(row().textContent).toBe("2Vitamin D");
    act(() => vi.advanceTimersByTime(600));
    expect(commit).toHaveBeenLastCalledWith(2);
    fireEvent.click(row());
    fireEvent.click(row());
    expect(row().getAttribute("aria-label")).toBe("Log Vitamin D");
    act(() => vi.advanceTimersByTime(600));
    expect(commit).toHaveBeenLastCalledWith(null);
    expect(commit).toHaveBeenCalledTimes(2);
  });
});
