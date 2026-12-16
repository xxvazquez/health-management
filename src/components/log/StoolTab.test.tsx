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
      isToday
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
        isToday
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
