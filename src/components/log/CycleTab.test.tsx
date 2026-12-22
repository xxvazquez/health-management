// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { CycleTab } from "./CycleTab";
import { onSaveFailure } from "@/lib/saveFailure";
import type { RawPeriodLog } from "@/lib/types";

const DAY = "2026-12-14";

const failures = vi.fn();
let stopListening = () => {};
beforeEach(() => {
  failures.mockClear();
  stopListening = onSaveFailure(failures);
});

afterEach(() => {
  stopListening();
  cleanup();
  vi.restoreAllMocks();
});

function setup(overrides: { periodLogs?: RawPeriodLog[]; onSetDay?: () => Promise<void>; onClearDay?: () => Promise<void> } = {}) {
  const onSetDay = vi.fn(overrides.onSetDay ?? (async () => {}));
  const onClearDay = vi.fn(overrides.onClearDay ?? (async () => {}));
  render(
    <CycleTab
      periodLogs={overrides.periodLogs ?? []}
      date={DAY}
      today={DAY}
      isDemoData={false}
      accent="red"
      onSetDay={onSetDay}
      onClearDay={onClearDay}
      onNavigateToDate={vi.fn()}
    />,
  );
  return { onSetDay, onClearDay };
}

const tap = (name: string) => act(async () => void fireEvent.click(screen.getByRole("button", { name })));

describe("CycleTab: period intensity", () => {
  it("sets the day's intensity", async () => {
    const { onSetDay } = setup();
    await tap("Light");
    expect(onSetDay).toHaveBeenCalledWith(DAY, "Light", []);
  });

  it("ignores a second tap while the first save is running", async () => {
    let finish = () => {};
    const { onSetDay } = setup({ onSetDay: () => new Promise<void>((resolve) => (finish = resolve)) });
    await tap("Light");
    await tap("Medium");
    expect(onSetDay).toHaveBeenCalledTimes(1);
    await act(async () => finish());
    await tap("Medium");
    expect(onSetDay).toHaveBeenCalledTimes(2);
  });

  it("can be tapped again after a failed save", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { onSetDay } = setup({ onSetDay: vi.fn().mockRejectedValueOnce(new Error("write failed")).mockResolvedValue(undefined) });
    await tap("Light");
    expect(failures).toHaveBeenCalledTimes(1);
    await tap("Light");
    expect(onSetDay).toHaveBeenCalledTimes(2);
  });

  it("can be tapped again after a failed clear", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const logged: RawPeriodLog = { id: "p1", date: DAY, intensity: "Light", collectionMethods: [], updatedAt: 0 };
    const { onClearDay } = setup({ periodLogs: [logged], onClearDay: vi.fn().mockRejectedValueOnce(new Error("write failed")).mockResolvedValue(undefined) });
    await tap("Light");
    await tap("Light");
    expect(onClearDay).toHaveBeenCalledTimes(2);
  });

  it("can change the collection method again after a failed save", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const logged: RawPeriodLog = { id: "p1", date: DAY, intensity: "Light", collectionMethods: [], updatedAt: 0 };
    const { onSetDay } = setup({ periodLogs: [logged], onSetDay: vi.fn().mockRejectedValueOnce(new Error("write failed")).mockResolvedValue(undefined) });
    await tap("Tampon");
    await tap("Tampon");
    expect(onSetDay).toHaveBeenNthCalledWith(2, DAY, "Light", ["Tampon"]);
  });
});

describe("CycleTab: collection method", () => {
  it("is offered only once the day has a flow", () => {
    setup();
    expect(screen.queryByRole("button", { name: "Tampon" })).toBeNull();
    expect(screen.getByText("Pick the flow first.")).toBeTruthy();
    cleanup();
    setup({ periodLogs: [{ id: "p1", date: DAY, intensity: "Heavy", collectionMethods: ["Pad"], updatedAt: 0 }] });
    expect(screen.getByRole("button", { name: "Heavy" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: "Pad" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: "Tampon" }).getAttribute("aria-pressed")).toBe("false");
  });
});

describe("CycleTab: period calendar", () => {
  it("pages the months with 44px tap targets on its arrows", async () => {
    setup();
    for (const name of ["Previous month", "Next month"]) {
      expect(screen.getByRole("button", { name }).classList.contains("tap-target")).toBe(true);
    }
    expect(screen.getByText("December 2026")).toBeTruthy();

    await tap("Next month");
    expect(screen.queryByText("December 2026")).toBeNull();
    expect(screen.getByText("March 2027")).toBeTruthy();

    await tap("Previous month");
    await tap("Previous month");
    expect(screen.getByText("November 2026")).toBeTruthy();
  });
});
