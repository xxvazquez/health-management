// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { useDrillDown } from "./useDrillDown";

afterEach(() => {
  cleanup();
});

/** A list screen that opens a section, which in turn opens a detail —
 * Health → Results → a marker. */
function Nested() {
  const [section, setSection] = useState(false);
  const [detail, setDetail] = useState(false);
  useDrillDown(section, () => {
    setSection(false);
    setDetail(false);
  });
  useDrillDown(detail, () => setDetail(false));
  return (
    <div>
      <span data-testid="state">{detail ? "detail" : section ? "section" : "list"}</span>
      <button type="button" onClick={() => setSection(true)}>
        Open section
      </button>
      <button type="button" onClick={() => setDetail(true)}>
        Open detail
      </button>
      <button type="button" onClick={() => setDetail(false)}>
        Close detail
      </button>
    </div>
  );
}

const state = () => screen.getByTestId("state").textContent;

describe("useDrillDown", () => {
  it("closes one level per Back when drill-downs are nested", async () => {
    render(<Nested />);
    act(() => screen.getByText("Open section").click());
    act(() => screen.getByText("Open detail").click());
    expect(state()).toBe("detail");

    act(() => window.history.back());
    await waitFor(() => expect(state()).toBe("section"));

    act(() => window.history.back());
    await waitFor(() => expect(state()).toBe("list"));
  });

  it("keeps the outer screen open when the inner one closes itself", async () => {
    render(<Nested />);
    act(() => screen.getByText("Open section").click());
    act(() => screen.getByText("Open detail").click());
    act(() => screen.getByText("Close detail").click());
    // The inner screen pops its own entry; give that popstate time to land.
    await new Promise((r) => setTimeout(r, 50));
    expect(state()).toBe("section");
  });
});
