// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ExerciseRow } from "./WorkoutTab";
import type { RawItem } from "@/lib/types";

vi.mock("@/lib/supabase/AuthContext", () => ({ useAuth: () => ({ session: null }) }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const rowing = {
  identity: "qa-row",
  itemType: "workout",
  rawName: "QA rowing",
  category: "Cardio",
  categoryId: null,
  isArchived: false,
  createdDate: "2026-12-01",
  reminderTime: null,
  unit: "minutes",
} as RawItem;

function setup(onLog: (value: number) => Promise<void>) {
  render(<ExerciseRow item={rowing} lastValue={25} loggedSets={[]} accent="green" onLog={onLog} onOpenEntry={vi.fn()} />);
  return screen.getByRole("button", { name: "Log QA rowing" });
}

describe("ExerciseRow: Log", () => {
  it("logs the stepper's value", async () => {
    const onLog = vi.fn(async () => {});
    const log = setup(onLog);
    await act(async () => void fireEvent.click(log));
    expect(onLog).toHaveBeenCalledWith(25);
    expect(log.hasAttribute("disabled")).toBe(false);
  });

  it("shows Saving… and ignores taps until the write lands", async () => {
    let finish = () => {};
    const onLog = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    const log = setup(onLog);
    await act(async () => void fireEvent.click(log));
    expect(log.textContent).toBe("Saving…");
    expect(log.hasAttribute("disabled")).toBe(true);
    await act(async () => void fireEvent.click(log));
    expect(onLog).toHaveBeenCalledTimes(1);
    await act(async () => finish());
    expect(log.textContent).toBe("Log");
  });

  it("is usable again after a failed write", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const onLog = vi.fn().mockRejectedValueOnce(new Error("write failed")).mockResolvedValue(undefined);
    const log = setup(onLog);
    await act(async () => void fireEvent.click(log));
    expect(error).toHaveBeenCalledWith("workout log failed", expect.any(Error));
    expect(log.textContent).toBe("Log");
    expect(log.hasAttribute("disabled")).toBe(false);
    await act(async () => void fireEvent.click(log));
    expect(onLog).toHaveBeenCalledTimes(2);
  });
});
