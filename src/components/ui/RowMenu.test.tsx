// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MenuSelect, RowMenu } from "./RowMenu";

afterEach(() => {
  cleanup();
});

const MEALS = ["Breakfast", "Lunch", "Dinner"].map((m) => ({ value: m, label: m }));

describe("MenuSelect", () => {
  it("shows its content over an invisible picker with the current value", () => {
    render(
      <MenuSelect value="Lunch" options={MEALS} onChange={() => {}} ariaLabel="Meal" className="control">
        Lunch
      </MenuSelect>,
    );
    const select = screen.getByRole("combobox", { name: "Meal" }) as HTMLSelectElement;
    expect(select.value).toBe("Lunch");
    expect(select.className).toContain("opacity-0");
    const wrapper = select.closest("label");
    expect(wrapper?.className).toContain("isolate");
    expect(wrapper?.className).toContain("control");
    expect(wrapper?.textContent).toContain("Lunch");
  });

  it("reports the picked value", async () => {
    const onChange = vi.fn();
    render(
      <MenuSelect value="Lunch" options={MEALS} onChange={onChange} ariaLabel="Meal">
        Lunch
      </MenuSelect>,
    );
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Meal" }), "Dinner");
    expect(onChange).toHaveBeenCalledWith("Dinner");
  });

  it("starts on the placeholder and ignores picking it", async () => {
    const onChange = vi.fn();
    render(
      <MenuSelect value="" placeholder="Choose…" options={MEALS} onChange={onChange} ariaLabel="Add exercise">
        Add exercise
      </MenuSelect>,
    );
    const select = screen.getByRole("combobox", { name: "Add exercise" }) as HTMLSelectElement;
    expect(select.options[0].textContent).toBe("Choose…");
    await userEvent.selectOptions(select, "");
    expect(onChange).not.toHaveBeenCalled();
    await userEvent.selectOptions(select, "Breakfast");
    expect(onChange).toHaveBeenCalledWith("Breakfast");
  });
});

describe("RowMenu", () => {
  it("shows the chosen option's label and reports changes", async () => {
    const onChange = vi.fn();
    render(<RowMenu value="Lunch" options={MEALS} onChange={onChange} ariaLabel="Meal" />);
    expect(screen.getByText("Lunch", { selector: "span" })).toBeTruthy();
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Meal" }), "Breakfast");
    expect(onChange).toHaveBeenCalledWith("Breakfast");
  });
});
