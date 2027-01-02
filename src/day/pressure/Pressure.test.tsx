// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, expect, it } from "vitest";
import type { Source } from "@/data/DataProvider";
import { imitateServer } from "@/data/imitation";
import { openStore } from "@/data/store";
import { leaveScreen } from "@/testing/leaveScreen";
import { DayScreen } from "../DayScreen";

let far: ReturnType<typeof imitateServer>;
let source: Source;
let n = 0;

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
});
beforeEach(async () => {
  far = imitateServer();
  source = { store: await openStore(`pressure-${++n}`), server: far.server, owner: "me" };
});
afterEach(async () => {
  await leaveScreen();
  source.store.close();
});

const card = async () => {
  render(<DayScreen open={async () => source} />);
  return within(await screen.findByRole("region", { name: "Blood pressure" }));
};
const click = (name: string | RegExp, inside: Pick<typeof screen, "getByRole"> = screen) => fireEvent.click(inside.getByRole("button", { name }));
const fill = (name: string, value: string) => fireEvent.change(screen.getByRole("textbox", { name }), { target: { value } });
const stored = () => far.rows("blood_pressure").map(({ systolic, diastolic, pulse }) => [systolic, diastolic, pulse]);

it("adds a reading, corrects it and deletes it", async () => {
  const shown = await card();
  click("Add a reading", shown);
  fill("Systolic", "76");
  fill("Diastolic", "118");
  click("Save");
  expect(screen.getByText("It has to be lower than systolic.")).toBeVisible();
  expect(stored()).toEqual([]);
  fill("Systolic", "132");
  fill("Diastolic", "76");
  click("Save");
  await waitFor(() => expect(stored()).toEqual([[132, 76, null]]));
  const before = far.rows("blood_pressure")[0].measured_at;
  click(/^132\/76 at .*, high$/, shown);
  fill("Systolic", "112");
  fill("Pulse", "62");
  click("Save");
  await waitFor(() => expect(stored()).toEqual([[112, 76, 62]]));
  expect(Date.parse(String(far.rows("blood_pressure")[0].measured_at))).toBe(Date.parse(String(before)));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  click(/^112\/76 at .*, normal$/, shown);
  click("Delete");
  click("Delete", within(screen.getByRole("alertdialog")));
  await waitFor(() => expect(stored()).toEqual([]));
});
