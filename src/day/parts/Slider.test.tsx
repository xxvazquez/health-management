// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Slider } from "./Slider";

afterEach(cleanup);

it("takes the stop where a drag ends once, and nothing from a drag that is broken off", () => {
  const onPick = vi.fn();
  render(<Slider label="Mood" stops={[1, 2, 3, 4, 5]} value={null} onPick={onPick} />);
  const line = screen.getByRole("group", { name: "Mood" });
  line.setPointerCapture = () => {};
  line.getBoundingClientRect = () => ({ left: 0, width: 100 }) as DOMRect;
  expect(line.querySelector(".full")).toBeNull();
  fireEvent.pointerDown(line, { clientX: 10, button: 0 });
  fireEvent.pointerMove(line, { clientX: 70 });
  expect([...line.querySelectorAll(".full")].map((part) => part.textContent)).toEqual(["", "", "", "4"]);
  fireEvent.pointerUp(line, { clientX: 70 });
  fireEvent.click(screen.getByRole("button", { name: "Mood 4" }));
  expect(onPick.mock.calls).toEqual([[4]]);
  fireEvent.pointerDown(line, { clientX: 10, button: 0 });
  fireEvent.pointerMove(line, { clientX: 90 });
  fireEvent.pointerCancel(line);
  expect(line.querySelector(".full")).toBeNull();
  expect(onPick).toHaveBeenCalledTimes(1);
});
