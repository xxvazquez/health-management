// @vitest-environment jsdom
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { DatePicker, DateTimePicker, MonthPicker, TimePicker, popoverPosition } from "./DatePicker";
import { Sheet } from "./Sheet";
import { todayISO } from "./pickers/dateUtils";

vi.mock("@/lib/usePreferences", () => ({ usePreferences: () => ({ prefs: { defaultTime: "09:00" } }) }));

// `phone` picks which shell the pickers use: a bottom sheet below 640px, an
// anchored popover above. Reduced motion so a sheet closes on the next tick.
let phone = false;
beforeAll(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("reduced-motion") || (query.includes("min-width: 640px") && !phone),
    media: query,
    addEventListener() {},
    removeEventListener() {},
  }));
});

afterAll(() => {
  vi.unstubAllGlobals();
});

afterEach(() => {
  cleanup();
  phone = false;
});

function day(iso: string) {
  const el = document.querySelector<HTMLButtonElement>(`[data-date="${iso}"]`);
  if (!el) throw new Error(`no day ${iso}`);
  return el;
}

/** A picker wired to real state, like a form would use it. */
function Controlled({ initial, onChange, ...props }: { initial: string; onChange?: (v: string) => void; optional?: boolean; min?: string; max?: string }) {
  const [value, setValue] = useState(initial);
  return (
    <DatePicker
      ariaLabel="Due"
      value={value}
      onChange={(v) => {
        setValue(v);
        onChange?.(v);
      }}
      {...props}
    />
  );
}

describe("DatePicker", () => {
  it("shows the date on its trigger and opens on the chosen day", async () => {
    render(<Controlled initial="2026-03-10" />);
    const trigger = screen.getByRole("button", { name: /^Due:/ });
    expect(trigger.textContent).toMatch(/2026/);
    await userEvent.click(trigger);
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(day("2026-03-10").getAttribute("aria-pressed")).toBe("true");
  });

  it("returns the picked day as YYYY-MM-DD and closes", async () => {
    const onChange = vi.fn();
    render(<Controlled initial="2026-03-10" onChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: /^Due:/ }));
    await userEvent.click(day("2026-03-15"));
    expect(onChange).toHaveBeenCalledWith("2026-03-15");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("pages to the next month", async () => {
    const onChange = vi.fn();
    render(<Controlled initial="2026-03-10" onChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: /^Due:/ }));
    await userEvent.click(screen.getByRole("button", { name: "Next month" }));
    await userEvent.click(day("2026-04-02"));
    expect(onChange).toHaveBeenCalledWith("2026-04-02");
  });

  it("won't pick a day outside min/max", async () => {
    const onChange = vi.fn();
    render(<Controlled initial="2026-03-10" min="2026-03-05" max="2026-03-20" onChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: /^Due:/ }));
    expect(day("2026-03-04")).toBeDisabled();
    expect(day("2026-03-21")).toBeDisabled();
    await userEvent.click(day("2026-03-21"));
    expect(onChange).not.toHaveBeenCalled();
  });

  it("offers Today only when today is allowed", async () => {
    const onChange = vi.fn();
    render(<Controlled initial="2026-03-10" onChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: /^Due:/ }));
    await userEvent.click(screen.getByRole("button", { name: "Today" }));
    expect(onChange).toHaveBeenCalledWith(todayISO());
    cleanup();
    render(<Controlled initial="2026-03-10" max="2000-01-01" />);
    await userEvent.click(screen.getByRole("button", { name: /^Due:/ }));
    expect(screen.queryByRole("button", { name: "Today" })).toBeNull();
  });

  it("clears an optional date to an empty string and shows the placeholder", async () => {
    const onChange = vi.fn();
    render(<Controlled initial="2026-03-10" optional onChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: /^Due:/ }));
    await userEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(onChange).toHaveBeenCalledWith("");
    expect(screen.getByRole("button", { name: "Due: None" })).toBeTruthy();
  });

  it("opens as a bottom sheet on a phone", async () => {
    phone = true;
    const onChange = vi.fn();
    render(<Controlled initial="2026-03-10" onChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: /^Due:/ }));
    expect(screen.getByRole("dialog", { name: "Date" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Close" })).toBeTruthy();
    await userEvent.click(day("2026-03-12"));
    expect(onChange).toHaveBeenCalledWith("2026-03-12");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
});

describe("DateTimePicker", () => {
  it("keeps the time when the day changes", async () => {
    const onChange = vi.fn();
    render(<DateTimePicker ariaLabel="Remind" value="2026-03-10T14:30" onChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: /^Remind:/ }));
    await userEvent.click(day("2026-03-15"));
    expect(onChange).toHaveBeenCalledWith("2026-03-15T14:30");
  });

  it("starts an unset time at the account's default time", async () => {
    const onChange = vi.fn();
    render(<DateTimePicker ariaLabel="Remind" value="" onChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: "Remind: None" }));
    const today = todayISO();
    await userEvent.click(day(today));
    expect(onChange).toHaveBeenCalledWith(`${today}T09:00`);
  });
});

describe("MonthPicker", () => {
  it("returns YYYY-MM and blocks months after max", async () => {
    const onChange = vi.fn();
    render(<MonthPicker ariaLabel="Month" value="2026-03" max="2026-05" onChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: /^Month:/ }));
    const months = screen.getAllByRole("button").filter((b) => /^[A-Z][a-z]{2}/.test(b.textContent ?? "") && !b.getAttribute("aria-label"));
    expect(months).toHaveLength(12);
    expect(months[5]).toBeDisabled();
    await userEvent.click(months[3]);
    expect(onChange).toHaveBeenCalledWith("2026-04");
  });
});

describe("pickers inside a form sheet", () => {
  function FormWith({ picker, onClose }: { picker: "date" | "time"; onClose: () => void }) {
    const [value, setValue] = useState("");
    return (
      <Sheet title="Upcoming appointment" titleId="f" onClose={onClose} form={{ onSubmit: (e) => e.preventDefault(), submitLabel: "Add" }}>
        {picker === "date" ? (
          <DatePicker ariaLabel="Date" value={value} onChange={setValue} />
        ) : (
          <TimePicker ariaLabel="Time" value={value} onChange={setValue} />
        )}
      </Sheet>
    );
  }

  it.each([false, true])("asks before discarding a picked date (phone: %s)", async (isPhone) => {
    phone = isPhone;
    const onClose = vi.fn();
    render(<FormWith picker="date" onClose={onClose} />);
    await userEvent.click(screen.getByRole("button", { name: /^Date:/ }));
    await userEvent.click(day(todayISO()));
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByText("Discard changes?")).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("asks before discarding a time set with Now", async () => {
    const onClose = vi.fn();
    render(<FormWith picker="time" onClose={onClose} />);
    await userEvent.click(screen.getByRole("button", { name: /^Time:/ }));
    await userEvent.click(screen.getByRole("button", { name: "Now" }));
    await userEvent.click(screen.getByRole("button", { name: "Done" }));
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByText("Discard changes?")).toBeTruthy();
  });

  it("still cancels straight away when a picker was only opened and closed", async () => {
    const onClose = vi.fn();
    render(<FormWith picker="date" onClose={onClose} />);
    await userEvent.click(screen.getByRole("button", { name: /^Date:/ }));
    await userEvent.keyboard("{Escape}");
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(screen.queryByText("Discard changes?")).toBeNull();
  });
});

describe("desktop popover inside a form sheet", () => {
  function Form() {
    const [date, setDate] = useState("");
    const [time, setTime] = useState("");
    return (
      <Sheet title="Upcoming appointment" titleId="p" onClose={() => {}} form={{ onSubmit: (e) => e.preventDefault(), submitLabel: "Add" }}>
        <DatePicker ariaLabel="Date" value={date} onChange={setDate} />
        <TimePicker ariaLabel="Time" value={time} onChange={setTime} />
      </Sheet>
    );
  }

  it.each(["Date", "Time"])("opens the %s picker outside the sheet's scroll area, so nothing clips it", async (name) => {
    render(<Form />);
    await userEvent.click(screen.getByRole("button", { name: new RegExp(`^${name}:`) }));
    const popover = screen.getAllByRole("dialog").at(-1)!;
    expect(popover.closest("form")).toBeNull();
    expect(popover.parentElement).toBe(document.body);
    expect(popover.className).toContain("fixed");
  });

  it("stays open while used inside, and closes from outside", async () => {
    render(<Form />);
    await userEvent.click(screen.getByRole("button", { name: /^Date:/ }));
    await userEvent.click(screen.getByRole("button", { name: "Next month" }));
    expect(screen.getByRole("button", { name: "Next month" })).toBeTruthy();
    await userEvent.click(screen.getByRole("dialog", { name: "Upcoming appointment" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Next month" })).toBeNull());
  });

  it("Done stays reachable: the time popover keeps its actions inside", async () => {
    render(<Form />);
    await userEvent.click(screen.getByRole("button", { name: /^Time:/ }));
    await userEvent.click(screen.getByRole("button", { name: "Done" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Done" })).toBeNull());
  });
});

describe("popoverPosition", () => {
  const view = { width: 1280, height: 800 };
  const panel = { width: 300, height: 360 };

  it("sits under the trigger, right edges lined up", () => {
    expect(popoverPosition({ top: 100, bottom: 132, right: 900 }, panel, view)).toEqual({ left: 600, top: 138 });
  });

  it("flips above the trigger when there's no room below", () => {
    expect(popoverPosition({ top: 600, bottom: 632, right: 900 }, panel, view)).toEqual({ left: 600, top: 234 });
  });

  it("stays inside the window at the edges", () => {
    expect(popoverPosition({ top: 100, bottom: 132, right: 120 }, panel, view).left).toBe(8);
    const tall = popoverPosition({ top: 300, bottom: 332, right: 900 }, { width: 300, height: 700 }, view);
    expect(tall.top).toBeGreaterThanOrEqual(8);
    expect(tall.top + 700).toBeLessThanOrEqual(800 - 8 + 0.5);
  });
});

describe("time wheels", () => {
  it("don't report a scroll still settling when the picker closes", async () => {
    const onChange = vi.fn();
    render(<TimePicker ariaLabel="Time" value="" onChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: /^Time/ }));
    const hours = screen.getByRole("listbox", { name: "Hours" });
    hours.dispatchEvent(new Event("scroll"));
    await userEvent.click(screen.getByRole("button", { name: "Done" }));
    // A browser reads a removed element's scroll position as 0.
    hours.scrollTop = 0;
    await new Promise((r) => setTimeout(r, 150));
    expect(onChange.mock.calls).toEqual([["12:00"]]);
  });
});

describe("TimePicker Done", () => {
  function Form({ initial = "", onClose = () => {} }: { initial?: string; onClose?: () => void }) {
    const [time, setTime] = useState(initial);
    return (
      <Sheet title="Upcoming appointment" titleId="d" onClose={onClose} form={{ onSubmit: (e) => e.preventDefault(), submitLabel: "Add" }}>
        <TimePicker ariaLabel="Time" value={time} onChange={setTime} optional placeholder="Optional" />
      </Sheet>
    );
  }
  const trigger = () => screen.getByRole("button", { name: /^Time/ });

  it("keeps the 12:00 an empty field shows, and counts it as a change", async () => {
    const onClose = vi.fn();
    render(<Form onClose={onClose} />);
    await userEvent.click(trigger());
    await userEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(trigger()).toHaveTextContent("12:00");
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByText("Discard changes?")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Discard" }));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it("keeps a time moved to on the wheels", async () => {
    render(<Form />);
    await userEvent.click(trigger());
    screen.getByRole("listbox", { name: "Hours" }).focus();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    await userEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(trigger()).toHaveTextContent("14:00");
  });

  it("leaves an existing time as it was, with nothing to discard", async () => {
    const onClose = vi.fn();
    render(<Form initial="10:30:00" onClose={onClose} />);
    await userEvent.click(trigger());
    await userEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(trigger()).toHaveTextContent("10:30");
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(screen.queryByText("Discard changes?")).toBeNull();
  });
});

describe("DateTimePicker Done", () => {
  // The mocked account default time is 09:00.
  function Form({ initial = "", onClose = () => {}, max }: { initial?: string; onClose?: () => void; max?: string }) {
    const [when, setWhen] = useState(initial);
    return (
      <Sheet title="Reading" titleId="w" onClose={onClose} form={{ onSubmit: (e) => e.preventDefault(), submitLabel: "Add" }}>
        <DateTimePicker ariaLabel="When" value={when} onChange={setWhen} max={max} optional />
        <output aria-label="Saved">{when}</output>
      </Sheet>
    );
  }
  const open = () => userEvent.click(screen.getByRole("button", { name: /^When/ }));
  const done = () => userEvent.click(screen.getByRole("button", { name: "Done" }));
  const saved = () => screen.getByLabelText("Saved").textContent;
  const otherDay = () => {
    const d = new Date();
    d.setDate(d.getDate() === 1 ? 2 : 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };

  it("keeps today at the shown time when nothing was touched", async () => {
    render(<Form />);
    await open();
    await done();
    expect(saved()).toBe(`${todayISO()}T09:00`);
  });

  it("keeps a picked date with the shown time", async () => {
    render(<Form />);
    await open();
    await userEvent.click(day(otherDay()));
    await done();
    expect(saved()).toBe(`${otherDay()}T09:00`);
  });

  it("keeps a picked time on the shown date", async () => {
    render(<Form />);
    await open();
    screen.getByRole("listbox", { name: "Hours" }).focus();
    await userEvent.keyboard("{ArrowDown}");
    await done();
    expect(saved()).toBe(`${todayISO()}T10:00`);
  });

  it("leaves an existing value as it was, with nothing to discard", async () => {
    const onClose = vi.fn();
    render(<Form initial="2026-03-04T07:15" onClose={onClose} />);
    await open();
    await done();
    expect(saved()).toBe("2026-03-04T07:15");
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(screen.queryByText("Discard changes?")).toBeNull();
  });

  it("saves nothing when the picker is closed without Done", async () => {
    render(<Form />);
    await open();
    await userEvent.keyboard("{Escape}");
    expect(saved()).toBe("");
  });

  it("doesn't fill in today when it's outside the allowed dates", async () => {
    render(<Form max="2020-01-01" />);
    await open();
    await done();
    expect(saved()).toBe("");
  });

  it("asks before discarding after Done filled it in, and Discard closes", async () => {
    const onClose = vi.fn();
    render(<Form onClose={onClose} />);
    await open();
    await done();
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByText("Discard changes?")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Keep Editing" }));
    expect(onClose).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await userEvent.click(screen.getByRole("button", { name: "Discard" }));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });
});
