// @vitest-environment jsdom
import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { leaveScreen } from "@/testing/leaveScreen";
import { IconChoice } from "./IconChoice";
import { picturesOf } from "./pictures";

afterEach(leaveScreen);

it("says that the icons load, and then draws every one, also by its second name", async () => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  render(<IconChoice tone="home" common={picturesOf(["sofa", "trash-2", "music"])} chosen={null} onPick={() => undefined} />);
  fireEvent.click(screen.getByRole("button", { name: "Icon" }));
  fireEvent.click(screen.getByRole("button", { name: "All" }));
  const sheet = within(screen.getByRole("dialog", { name: "Icons" }));
  expect(sheet.getByText("Loading the icons…")).toBeTruthy();
  expect(sheet.queryByRole("group")).toBeNull();

  const common = await sheet.findByRole("group", { name: "Common" }, { timeout: 10_000 });
  expect(sheet.queryByText("Loading the icons…")).toBeNull();
  const drawn = [...common.querySelectorAll("svg"), ...sheet.getByRole("group", { name: "All" }).querySelectorAll("svg")];
  expect(drawn.length).toBeGreaterThan(100);
  expect(drawn.filter((svg) => !svg.childElementCount)).toEqual([]);
}, 20_000);
