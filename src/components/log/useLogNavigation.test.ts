// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { NAV_RESELECT_EVENT } from "@/lib/useDrillDown";
import { useLogNavigation, type LogNavigationInput } from "./useLogNavigation";

const TODAY = "2026-06-15";

function setup(url = "/log/", overrides: Partial<LogNavigationInput> = {}) {
  window.history.replaceState(null, "", url);
  const push = vi.spyOn(window.history, "pushState");
  const onSelect = vi.fn();
  const props: LogNavigationInput = {
    today: TODAY,
    status: "ready",
    isVisible: () => true,
    onSelect,
    ...overrides,
  };
  const hook = renderHook((p: LogNavigationInput) => useLogNavigation(p), { initialProps: props });
  return { ...hook, props, onSelect, added: () => push.mock.calls.length };
}

const location = () => window.location.pathname + window.location.search;
const reselect = (detail: string) => {
  const e = new CustomEvent(NAV_RESELECT_EVENT, { detail, cancelable: true });
  act(() => void window.dispatchEvent(e));
  return e;
};

beforeEach(() => {
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("useLogNavigation: opening Log", () => {
  it("opens on Summary for today with no ?tab=, adding no history", () => {
    const { result, onSelect, added } = setup("/log/");
    expect(result.current.tab).toBe("summary");
    expect(result.current.date).toBe(TODAY);
    expect(onSelect).not.toHaveBeenCalled();
    expect(added()).toBe(0);
  });

  it("opens a ?tab= link on that section from the first render, without a new history entry", () => {
    const { result, onSelect, added } = setup("/log/?tab=workout");
    expect(result.current.tab).toBe("workout");
    expect(onSelect).toHaveBeenCalledWith("workout");
    expect(location()).toBe("/log/?tab=workout");
    expect(added()).toBe(0);
  });

  it("opens on Summary for an unknown ?tab=", () => {
    const { result, onSelect } = setup("/log/?tab=nonsense");
    expect(result.current.tab).toBe("summary");
    expect(onSelect).not.toHaveBeenCalled();
  });
});

describe("useLogNavigation: switching sections", () => {
  it("pushes one history entry per section and runs the page's resets", () => {
    const { result, onSelect, added } = setup();
    act(() => result.current.openSection("habit"));
    expect(result.current.tab).toBe("habit");
    expect(location()).toBe("/log/?tab=habit");
    expect(window.history.state).toEqual({ logSection: true, depth: 1 });
    act(() => result.current.selectTab("coffee"));
    expect(location()).toBe("/log/?tab=coffee");
    expect(added()).toBe(2);
    expect(onSelect.mock.calls.map((c) => c[0])).toEqual(["habit", "coffee"]);
  });

  it("rewrites the current entry with replace, and leaves history alone with none", () => {
    const { result, added } = setup("/log/?tab=habit");
    act(() => result.current.selectTab("summary", "replace"));
    expect(location()).toBe("/log/");
    expect(window.history.state).toBeNull();
    act(() => result.current.selectTab("cycle", "none"));
    expect(result.current.tab).toBe("cycle");
    expect(location()).toBe("/log/");
    expect(added()).toBe(0);
  });

  it("selecting the same section again re-runs the resets", () => {
    const { result, onSelect } = setup("/log/?tab=food");
    act(() => result.current.selectTab("food", "none"));
    expect(onSelect).toHaveBeenCalledTimes(2);
  });
});

describe("useLogNavigation: Back and forward", () => {
  it("follows Back and forward between Summary and a section", async () => {
    const { result } = setup();
    act(() => result.current.openSection("supplement"));
    act(() => window.history.back());
    await waitFor(() => expect(result.current.tab).toBe("summary"));
    expect(location()).toBe("/log/");
    act(() => window.history.forward());
    await waitFor(() => expect(result.current.tab).toBe("supplement"));
  });

  it("steps back through sections one at a time", async () => {
    const { result } = setup();
    act(() => result.current.openSection("habit"));
    act(() => result.current.selectTab("coffee"));
    act(() => window.history.back());
    await waitFor(() => expect(result.current.tab).toBe("habit"));
  });

  it("does not record history for a Back it follows", async () => {
    const { result, added } = setup();
    act(() => result.current.openSection("habit"));
    act(() => window.history.back());
    await waitFor(() => expect(result.current.tab).toBe("summary"));
    expect(added()).toBe(1);
  });
});

describe("useLogNavigation: ‹ Log", () => {
  it("goes back through history when Summary is the page underneath", async () => {
    const { result, added } = setup();
    act(() => result.current.openSection("habit"));
    act(() => result.current.backToList());
    await waitFor(() => expect(result.current.tab).toBe("summary"));
    expect(location()).toBe("/log/");
    expect(added()).toBe(1);
    // It went back, so Forward reopens the section.
    act(() => window.history.forward());
    await waitFor(() => expect(result.current.tab).toBe("habit"));
  });

  it("from a direct link, replaces the URL with Summary rather than leaving the page", () => {
    const { result, added } = setup("/log/?tab=habit");
    act(() => result.current.backToList());
    expect(result.current.tab).toBe("summary");
    expect(location()).toBe("/log/");
    expect(added()).toBe(0);
  });
});

describe("useLogNavigation: straight back to Summary", () => {
  it("re-tapping Log after several section switches returns to Summary, not the previous section", async () => {
    const { result } = setup();
    act(() => result.current.selectTab("habit"));
    act(() => result.current.selectTab("workout"));
    act(() => result.current.selectTab("coffee"));
    expect(window.history.state).toEqual({ logSection: true, depth: 3 });
    reselect("/log");
    await waitFor(() => expect(result.current.tab).toBe("summary"));
    expect(location()).toBe("/log/");
    expect(window.history.state).toBeNull();
  });

  it("keeps Back and Forward sensible afterwards: Forward walks the sections again", async () => {
    const { result } = setup();
    act(() => result.current.selectTab("habit"));
    act(() => result.current.selectTab("workout"));
    reselect("/log");
    await waitFor(() => expect(result.current.tab).toBe("summary"));
    act(() => window.history.forward());
    await waitFor(() => expect(result.current.tab).toBe("habit"));
    act(() => window.history.forward());
    await waitFor(() => expect(result.current.tab).toBe("workout"));
    act(() => window.history.back());
    await waitFor(() => expect(result.current.tab).toBe("habit"));
  });

  it("‹ Log after several switches also returns straight to Summary", async () => {
    const { result } = setup();
    act(() => result.current.openSection("habit"));
    act(() => result.current.selectTab("cycle"));
    act(() => result.current.backToList());
    await waitFor(() => expect(result.current.tab).toBe("summary"));
    expect(location()).toBe("/log/");
  });

  it("from a linked section with switches on top, returns to Summary in the linked entry's place", async () => {
    const { result, added } = setup("/log/?tab=habit");
    act(() => result.current.selectTab("workout"));
    act(() => result.current.selectTab("coffee"));
    reselect("/log");
    await waitFor(() => expect(result.current.tab).toBe("summary"));
    expect(location()).toBe("/log/");
    expect(added()).toBe(2);
    // Forward still reopens what was opened after the link.
    act(() => window.history.forward());
    await waitFor(() => expect(result.current.tab).toBe("workout"));
  });

  it("counts from a Summary opened as a tab, returning to the nearest one", async () => {
    const { result } = setup();
    act(() => result.current.selectTab("habit"));
    act(() => result.current.selectTab("summary"));
    expect(window.history.state).toEqual({ logSection: true, depth: 0 });
    act(() => result.current.selectTab("workout"));
    reselect("/log");
    await waitFor(() => expect(result.current.tab).toBe("summary"));
    act(() => window.history.back());
    await waitFor(() => expect(result.current.tab).toBe("habit"));
  });

  it("treats a section entry without a depth as one step above Summary", async () => {
    const { result } = setup();
    act(() => result.current.openSection("habit"));
    window.history.replaceState({ logSection: true }, "", "/log/?tab=habit");
    reselect("/log");
    await waitFor(() => expect(result.current.tab).toBe("summary"));
    expect(location()).toBe("/log/");
  });

  it("a plain Back after returning still behaves like Back", async () => {
    const { result } = setup();
    act(() => result.current.selectTab("habit"));
    reselect("/log");
    await waitFor(() => expect(result.current.tab).toBe("summary"));
    act(() => result.current.selectTab("coffee"));
    act(() => window.history.back());
    await waitFor(() => expect(result.current.tab).toBe("summary"));
    expect(location()).toBe("/log/");
  });
});

describe("useLogNavigation: re-tapping Log", () => {
  it("returns from a section to Summary and claims the tap", async () => {
    const { result } = setup();
    act(() => result.current.openSection("workout"));
    const e = reselect("/log");
    expect(e.defaultPrevented).toBe(true);
    await waitFor(() => expect(result.current.tab).toBe("summary"));
  });

  it("scrolls Summary to the top", () => {
    setup();
    const e = reselect("/log");
    expect(e.defaultPrevented).toBe(true);
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: "smooth" });
  });

  it("ignores a re-tap of another tab", () => {
    const { result } = setup("/log/?tab=habit");
    const e = reselect("/agenda");
    expect(e.defaultPrevented).toBe(false);
    expect(result.current.tab).toBe("habit");
  });
});

describe("useLogNavigation: hidden sections", () => {
  it("moves a link to a hidden section to the day, and the URL follows in the same entry", () => {
    const { result, onSelect, added } = setup("/log/?tab=food", { isVisible: (d) => d !== "food" });
    expect(result.current.tab).toBe("summary");
    expect(location()).toBe("/log/");
    expect(added()).toBe(0);
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it("opens the day for a Stool link, which is logged there", () => {
    expect(setup("/log/?tab=stool").result.current.tab).toBe("summary");
  });

  it("hides Paper entry with Supplements", () => {
    expect(setup("/log/?tab=paper").result.current.tab).toBe("paper");
    expect(setup("/log/?tab=paper", { isVisible: (d) => d !== "supplement" }).result.current.tab).toBe("summary");
  });

  it("keeps the history entry's state when it rewrites the URL, so ‹ Log still works", async () => {
    const { result, rerender, props } = setup();
    act(() => result.current.openSection("habit"));
    rerender({ ...props, isVisible: (d) => d !== "habit" });
    expect(result.current.tab).toBe("summary");
    expect(window.history.state).toEqual({ logSection: true, depth: 1 });
    act(() => result.current.backToList());
    await waitFor(() => expect(window.history.state?.logSection).toBeUndefined());
    expect(result.current.tab).toBe("summary");
    expect(location()).toBe("/log/");
  });

  it("leaves the URL alone while waiting for the first load", () => {
    setup("/log/?tab=coffee", { status: "loading", isVisible: (d) => d !== "coffee" });
    expect(location()).toBe("/log/?tab=coffee");
  });

  it("waits for the first load before deciding a section is hidden", () => {
    const { result, rerender, props } = setup("/log/?tab=coffee", { status: "loading", isVisible: (d) => d !== "coffee" });
    expect(result.current.tab).toBe("coffee");
    rerender({ ...props, status: "ready" });
    expect(result.current.tab).toBe("summary");
    expect(location()).toBe("/log/");
  });

  it("moves off a section hidden later from Settings", () => {
    const { result, rerender, props } = setup("/log/?tab=habit");
    rerender({ ...props, isVisible: (d) => d !== "habit" });
    expect(result.current.tab).toBe("summary");
    expect(location()).toBe("/log/");
  });

  it("keeps the day and its timeline, which can't be hidden", () => {
    expect(setup("/log/", { isVisible: () => false }).result.current.tab).toBe("summary");
    expect(setup("/log/?tab=timeline", { isVisible: () => false }).result.current.tab).toBe("timeline");
  });
});

describe("useLogNavigation: overnight", () => {
  it("moves on to the new day when left open on today", () => {
    const { result, rerender, props } = setup();
    rerender({ ...props, today: "2026-06-16" });
    expect(result.current.date).toBe("2026-06-16");
  });

  it("keeps a day that was picked", () => {
    const { result, rerender, props } = setup();
    act(() => result.current.setDate("2026-06-10"));
    rerender({ ...props, today: "2026-06-16" });
    expect(result.current.date).toBe("2026-06-10");
  });

  it("follows the next midnight again after returning to today", () => {
    const { result, rerender, props } = setup();
    rerender({ ...props, today: "2026-06-16" });
    act(() => result.current.setDate("2026-06-12"));
    act(() => result.current.setDate("2026-06-16"));
    rerender({ ...props, today: "2026-06-17" });
    expect(result.current.date).toBe("2026-06-17");
  });

  it("keeps the open section across midnight", () => {
    const { result, rerender, props } = setup("/log/?tab=habit");
    rerender({ ...props, today: "2026-06-16" });
    expect(result.current.tab).toBe("habit");
  });
});
