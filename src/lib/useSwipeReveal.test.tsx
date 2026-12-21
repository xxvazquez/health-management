// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { SWIPE_REVEAL_CLASS, useSwipeReveal } from "./useSwipeReveal";

afterEach(() => {
  cleanup();
});

/** A list row wired the way the app's rows use the hook. */
function Row() {
  const { revealed, onTouchStart, onTouchEnd } = useSwipeReveal();
  return (
    <div data-testid="row" className="group" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} style={{ touchAction: "pan-y" }}>
      Dentist
      <span data-testid="actions" className={revealed ? SWIPE_REVEAL_CLASS.shown : SWIPE_REVEAL_CLASS.hidden}>
        <button type="button">Delete</button>
      </span>
    </div>
  );
}

function swipe(row: HTMLElement, fromX: number, toX: number, y = 20) {
  fireEvent.touchStart(row, { touches: [{ clientX: fromX, clientY: y }] });
  fireEvent.touchEnd(row, { changedTouches: [{ clientX: toX, clientY: y }] });
}

const shown = () => screen.getByTestId("actions").className === SWIPE_REVEAL_CLASS.shown;

describe("useSwipeReveal", () => {
  it("starts with the actions out of the way, but reachable by hover/focus from lg", () => {
    render(<Row />);
    expect(shown()).toBe(false);
    const hidden = SWIPE_REVEAL_CLASS.hidden;
    expect(hidden).toContain("pointer-events-none");
    expect(hidden).toContain("lg:group-hover:opacity-100");
    expect(hidden).toContain("lg:group-has-focus-visible:pointer-events-auto");
  });

  it("reveals the actions on a left swipe and hides them on a right swipe", () => {
    render(<Row />);
    const row = screen.getByTestId("row");
    swipe(row, 300, 200);
    expect(shown()).toBe(true);
    swipe(row, 200, 300);
    expect(shown()).toBe(false);
  });

  it("ignores a tap or a small sideways drift while scrolling", () => {
    render(<Row />);
    const row = screen.getByTestId("row");
    swipe(row, 300, 300);
    expect(shown()).toBe(false);
    swipe(row, 300, 280);
    expect(shown()).toBe(false);
    swipe(row, 300, 200);
    swipe(row, 200, 220);
    expect(shown()).toBe(true);
  });

  it("ignores a touch end with no matching start", () => {
    render(<Row />);
    fireEvent.touchEnd(screen.getByTestId("row"), { changedTouches: [{ clientX: 0, clientY: 0 }] });
    expect(shown()).toBe(false);
  });
});
