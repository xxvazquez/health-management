// @vitest-environment jsdom
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Sheet } from "./Sheet";
import { useState } from "react";
import { SwitchRow } from "./Switch";
import { Segmented } from "./Segmented";
import { Chip } from "./Chip";
import { StarRating } from "./StarRating";
import { NumberStepper } from "./NumberStepper";
import { DurationStepper } from "./DurationStepper";

// Reduced motion, so a close runs on the next tick instead of after the
// 200ms exit animation; a desktop width, so the swipe-to-dismiss is off.
beforeAll(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("reduced-motion"),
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
  document.body.style.overflow = "";
});

describe("Sheet (read-only)", () => {
  it("is a modal dialog named by its title, and locks the page scroll while open", () => {
    const { unmount } = render(
      <Sheet title="Breakfast" titleId="t" onClose={() => {}}>
        <p>Oats</p>
      </Sheet>,
    );
    const dialog = screen.getByRole("dialog", { name: "Breakfast" });
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(screen.getByText("Oats")).toBeTruthy();
    expect(document.body.style.overflow).toBe("hidden");
    unmount();
    expect(document.body.style.overflow).toBe("");
  });

  it("keeps the page locked until the last of two sheets closes", () => {
    const first = render(
      <Sheet title="Outer" titleId="a" onClose={() => {}}>
        <p>outer</p>
      </Sheet>,
    );
    const second = render(
      <Sheet title="Inner" titleId="b" onClose={() => {}}>
        <p>inner</p>
      </Sheet>,
    );
    second.unmount();
    expect(document.body.style.overflow).toBe("hidden");
    first.unmount();
    expect(document.body.style.overflow).toBe("");
  });

  it.each([
    ["the close button", async () => userEvent.click(screen.getByRole("button", { name: "Close" }))],
    ["Escape", async () => userEvent.keyboard("{Escape}")],
  ])("closes from %s", async (_way, act) => {
    const onClose = vi.fn();
    render(
      <Sheet title="Breakfast" titleId="t" onClose={onClose}>
        <p>Oats</p>
      </Sheet>,
    );
    await act();
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it("closes once even when asked twice in a row", async () => {
    const onClose = vi.fn();
    render(
      <Sheet title="Breakfast" titleId="t" onClose={onClose}>
        <p>Oats</p>
      </Sheet>,
    );
    const close = screen.getByRole("button", { name: "Close" });
    await userEvent.click(close);
    await userEvent.click(close);
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("shows a pushed screen's back button", async () => {
    const onBack = vi.fn();
    render(
      <Sheet title="Pick foods" titleId="t" onClose={() => {}} back={{ label: "Recipe", onClick: onBack }}>
        <p>list</p>
      </Sheet>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Recipe" }));
    expect(onBack).toHaveBeenCalled();
  });
});

describe("Sheet (form)", () => {
  function renderForm(props: { busy?: boolean; onSubmit?: () => void; onClose?: () => void } = {}) {
    const onSubmit = vi.fn((e: { preventDefault: () => void }) => {
      e.preventDefault();
      props.onSubmit?.();
    });
    const onClose = vi.fn(props.onClose);
    render(
      <Sheet title="New reminder" titleId="t" onClose={onClose} form={{ onSubmit, submitLabel: "Add", busy: props.busy, busyLabel: "Adding…" }}>
        <input aria-label="Title" />
        <input aria-label="Search" data-search-field="" />
      </Sheet>,
    );
    return { onSubmit, onClose };
  }

  it("submits from the header action", async () => {
    const { onSubmit } = renderForm();
    await userEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("can't submit again while a save is in flight", async () => {
    const { onSubmit } = renderForm({ busy: true });
    const action = screen.getByRole("button", { name: "Adding…" });
    expect(action).toBeDisabled();
    await userEvent.type(screen.getByRole("textbox", { name: "Title" }), "x{Enter}");
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("cancels straight away when nothing was typed, or only a search", async () => {
    const { onClose } = renderForm();
    await userEvent.type(screen.getByRole("textbox", { name: "Search" }), "milk");
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(screen.queryByText("Discard changes?")).toBeNull();
  });

  it("asks before throwing away typed changes", async () => {
    const { onClose } = renderForm();
    await userEvent.type(screen.getByRole("textbox", { name: "Title" }), "Call the dentist");
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByText("Discard changes?")).toBeTruthy();

    await userEvent.click(screen.getByRole("button", { name: "Keep Editing" }));
    expect(screen.queryByText("Discard changes?")).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole("textbox", { name: "Title" })).toHaveValue("Call the dentist");

    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await userEvent.click(screen.getByRole("button", { name: "Discard" }));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });
});

describe("Sheet (form) with tapped choices", () => {
  function Controls() {
    const [on, setOn] = useState(false);
    const [kind, setKind] = useState<"note" | "decision">("note");
    const [chip, setChip] = useState(false);
    const [stars, setStars] = useState<number | null>(null);
    const [kg, setKg] = useState(60);
    const [minutes, setMinutes] = useState(30);
    const [colour, setColour] = useState("");
    return (
      <>
        <SwitchRow label="Discussed" on={on} onChange={setOn} />
        <Segmented value={kind} onChange={setKind} options={[["note", "Note"], ["decision", "Decision"]]} />
        <Chip active={chip} onClick={() => setChip(!chip)}>Dentist</Chip>
        <StarRating value={stars} onChange={setStars} />
        <NumberStepper value={kg} onChange={setKg} unit="kg" />
        <DurationStepper totalMinutes={minutes} onChange={setMinutes} />
        {/* A hand-built choice, like the Stool sheet's colour swatches. */}
        <button type="button" aria-label="Brown" aria-pressed={colour === "brown"} onClick={() => setColour("brown")} />
        <button type="button" aria-expanded={false}>More options</button>
      </>
    );
  }
  function renderForm() {
    const onClose = vi.fn();
    const onSubmit = vi.fn((e: { preventDefault: () => void }) => e.preventDefault());
    render(
      <Sheet title="Edit entry" titleId="c" onClose={onClose} form={{ onSubmit, submitLabel: "Done" }}>
        <Controls />
      </Sheet>,
    );
    return { onClose, onSubmit };
  }

  it.each([
    ["a switch", () => screen.getByRole("switch", { name: "Discussed" })],
    ["a segment", () => screen.getByRole("button", { name: "Decision" })],
    ["a chip", () => screen.getByRole("button", { name: "Dentist" })],
    ["a star rating", () => screen.getByRole("radio", { name: "3 stars" })],
    ["a number stepper", () => screen.getAllByRole("button", { name: /^Increase by/ })[0]],
    ["a duration stepper", () => screen.getAllByRole("button", { name: /^Increase by 15m/ })[0]],
    ["a hand-built choice", () => screen.getByRole("button", { name: "Brown" })],
  ])("asks before discarding a change made with %s", async (_, control) => {
    const { onClose } = renderForm();
    await userEvent.click(control());
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByText("Discard changes?")).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("closes straight away when only a disclosure was opened", async () => {
    const { onClose } = renderForm();
    await userEvent.click(screen.getByRole("button", { name: "More options" }));
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(screen.queryByText("Discard changes?")).toBeNull();
  });

  it("keeps the change on Keep Editing, and closes without saving on Discard", async () => {
    const { onClose, onSubmit } = renderForm();
    await userEvent.click(screen.getByRole("switch", { name: "Discussed" }));
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await userEvent.click(screen.getByRole("button", { name: "Keep Editing" }));
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole("switch", { name: "Discussed" })).toHaveAttribute("aria-checked", "true");

    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await userEvent.click(screen.getByRole("button", { name: "Discard" }));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
