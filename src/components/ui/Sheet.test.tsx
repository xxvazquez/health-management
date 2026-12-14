// @vitest-environment jsdom
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Sheet } from "./Sheet";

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
