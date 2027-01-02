// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useBackCloses } from "./back";

const closed: string[] = [];
function Open({ name }: { name: string }) {
  useBackCloses(true, () => closed.push(name));
  return <p>{name}</p>;
}
const settled = () => act(() => new Promise((later) => setTimeout(later, 30)));

it("leaves the history alone when a question closes over a sheet, so a Back at that moment closes the sheet", async () => {
  const before = window.history.length;
  const step = vi.spyOn(window.history, "back");
  const view = render(<></>);
  const show = async (...names: string[]) => {
    view.rerender(<>{["sheet", ...names].map((name) => <Open key={name} name={name} />)}</>);
    await settled();
  };
  await show();
  await show("question");
  await show();
  await show("another");
  await show();
  expect(step).not.toHaveBeenCalled();
  // The second question took the place of the first.
  expect(window.history.length).toBe(before + 2);
  window.history.go(-1);
  await waitFor(() => expect(closed).toEqual(["sheet"]));
  expect(screen.getByText("sheet")).toBeTruthy();

  // Once nothing is open, nothing is left behind for Back.
  cleanup();
  await waitFor(() => expect(window.history.state?.layer).toBeUndefined());
  expect(closed).toEqual(["sheet"]);
});
