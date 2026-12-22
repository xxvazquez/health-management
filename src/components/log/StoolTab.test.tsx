// @vitest-environment jsdom
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { StoolTab } from "./StoolTab";
import { makeStoolLog } from "@/lib/testFixtures";
import type { ResolvedStoolOptions } from "@/lib/useStoolOptions";

const options: ResolvedStoolOptions = { color: [], symptom: [], floatation: [], characteristic: [], swatchFor: () => null };

beforeAll(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} }));
});
afterAll(() => vi.unstubAllGlobals());
afterEach(cleanup);

function setup(onSave: () => Promise<boolean>) {
  render(
    <StoolTab
      entries={[]}
      options={options}
      isDemoData={false}
      isPending={() => false}
      accent="brown"
      onSave={vi.fn(onSave)}
      onUpdate={vi.fn(async () => true)}
      onDelete={vi.fn(async () => true)}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: /^Type 4/ }));
  return () => act(async () => void fireEvent.click(screen.getByRole("button", { name: "Add" })));
}

describe("StoolTab: saving a new entry", () => {
  it("closes the sheet once the entry is saved", async () => {
    const add = setup(async () => true);
    await add();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("keeps the sheet and its choices open when the save fails, so Add can be tapped again", async () => {
    const onSave = vi.fn().mockResolvedValueOnce(false).mockResolvedValue(true);
    const add = setup(onSave);
    await add();
    expect(screen.getByRole("dialog")).toBeTruthy();
    const addButton = screen.getByRole("button", { name: "Add" });
    expect(addButton.hasAttribute("disabled")).toBe(false);
    await add();
    expect(onSave).toHaveBeenCalledTimes(2);
    expect(onSave).toHaveBeenLastCalledWith(expect.objectContaining({ bristolScores: [4] }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
});

describe("StoolTab: pellets and pieces", () => {
  it("saves both when both are picked", async () => {
    const onSave = vi.fn().mockResolvedValue(true);
    const add = setup(onSave);
    fireEvent.click(screen.getByRole("button", { name: "3–6 pellets" }));
    fireEvent.click(screen.getByRole("button", { name: "1–2 pieces" }));
    await add();
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ amount: "3–6 pellets", pieceAmount: "1–2 pieces" }));
  });

  it("keeps a piece count stored in amount when pellets are added to it", async () => {
    const onUpdate = vi.fn(async () => true);
    render(
      <StoolTab
        entries={[makeStoolLog({ id: "s1", amount: "2–3 pieces" })]}
        options={options}
        isDemoData={false}
        isPending={() => false}
        accent="brown"
        onSave={vi.fn(async () => true)}
        onUpdate={onUpdate}
        onDelete={vi.fn(async () => true)}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /2–3 pieces/ }));
    expect(screen.getByRole("button", { name: "2–3 pieces" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "1 pellet" }));
    await act(async () => void fireEvent.click(screen.getByRole("button", { name: "Done" })));
    expect(onUpdate).toHaveBeenCalledWith("s1", expect.objectContaining({ amount: "1 pellet", pieceAmount: "2–3 pieces" }));
  });
});

describe("StoolTab: the day's strip", () => {
  const props = { options, isDemoData: false, isPending: () => false, accent: "brown", onSave: vi.fn(async () => true), onUpdate: vi.fn(async () => true), onDelete: vi.fn(async () => true) };

  it("opens the form with the tapped type and saves nothing by itself", () => {
    render(<StoolTab {...props} entries={[]} />);
    fireEvent.click(screen.getByRole("button", { name: /^Type 2/ }));
    expect(screen.getByRole("dialog")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(props.onSave).not.toHaveBeenCalled();
  });

  it("opens an empty form from +", () => {
    render(<StoolTab {...props} entries={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "Add a movement" }));
    expect(screen.getByRole("button", { name: "Add" }).hasAttribute("disabled")).toBe(true);
  });

  it("shows the last movement only on a day without one", () => {
    const last = { entry: makeStoolLog({ bristolScores: [1], amount: null, size: "Small" }), when: "Yesterday" };
    const { rerender } = render(<StoolTab {...props} entries={[]} last={last} />);
    expect(screen.getByText("Last: Yesterday, type 1, small, brown, 5 min")).toBeTruthy();
    rerender(<StoolTab {...props} entries={[makeStoolLog({ bristolScores: [4] })]} last={last} />);
    expect(screen.queryByText(/^Last:/)).toBeNull();
    expect(screen.getByRole("button", { name: /Type 4.*Edit/ })).toBeTruthy();
  });
});
