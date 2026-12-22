// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { CheckIn } from "@/lib/supabase/checkins";
import { CheckInCard } from "./CheckInCard";

const checkIn = (p: Partial<CheckIn> = {}): CheckIn => ({ date: "2026-12-14", mood: 2, energy: 2, overwhelm: 3, note: "", ...p });
const step = (scale: string, name: RegExp) => within(screen.getByRole("group", { name: scale })).getByRole("button", { name });

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("CheckInCard", () => {
  it("saves one scale per tap, and clears the chosen step when tapped again", () => {
    const onSave = vi.fn();
    render(<CheckInCard checkIn={checkIn({ energy: null })} onSave={onSave} />);
    fireEvent.click(step("Energy", /^4/));
    expect(onSave).toHaveBeenLastCalledWith({ energy: 4 });
    expect(step("Mood", /^2/).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(step("Mood", /^2/));
    expect(onSave).toHaveBeenLastCalledWith({ mood: null });
  });

  it("closes to one line on a phone shortly after the third answer; Edit keeps it open until Done", () => {
    const props = { onSave: vi.fn(), collapsible: true };
    const { rerender } = render(<CheckInCard {...props} checkIn={checkIn({ overwhelm: null })} />);
    rerender(<CheckInCard {...props} checkIn={checkIn()} />);
    expect(screen.getByRole("group", { name: "Mood" })).toBeTruthy();
    act(() => void vi.advanceTimersByTime(1000));
    expect(screen.queryByRole("group", { name: "Mood" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Mood 2, energy 2, overwhelm 3.*Edit/ }));
    act(() => void vi.advanceTimersByTime(5000));
    expect(screen.getByRole("group", { name: "Mood" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(screen.queryByRole("group", { name: "Mood" })).toBeNull();
  });

  it("starts as one line when already answered on a phone, and stays open elsewhere", () => {
    render(<CheckInCard checkIn={checkIn()} onSave={vi.fn()} collapsible />);
    expect(screen.queryByRole("group")).toBeNull();
    cleanup();
    render(<CheckInCard checkIn={checkIn()} onSave={vi.fn()} />);
    act(() => void vi.advanceTimersByTime(5000));
    expect(screen.getAllByRole("group")).toHaveLength(3);
  });

  it("shows the note only on a day that has one", () => {
    render(<CheckInCard checkIn={checkIn({ note: "Slept badly" })} onSave={vi.fn()} />);
    expect((screen.getByLabelText("Check-in note") as HTMLTextAreaElement).value).toBe("Slept badly");
    cleanup();
    render(<CheckInCard checkIn={checkIn()} onSave={vi.fn()} />);
    expect(screen.queryByLabelText("Check-in note")).toBeNull();
  });
});
