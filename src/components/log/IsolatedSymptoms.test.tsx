// @vitest-environment jsdom
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { IsolatedSymptoms } from "./IsolatedSymptoms";
import { formatDateLabel } from "./logSections";

const TODAY = "2026-12-14";

const observations = [
  { id: "o1", happenedOn: "2026-12-13", title: "QA knee pain", body: "Sharp on stairs, gone by evening." },
  { id: "o2", happenedOn: "2026-09-02", title: "QA rash", body: null },
];

// jsdom lays nothing out, so every element would look hidden to the dialog's focus handling.
const offsetParent = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetParent");

beforeAll(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} }));
  Object.defineProperty(HTMLElement.prototype, "offsetParent", { configurable: true, get: () => document.body });
});
afterAll(() => {
  vi.unstubAllGlobals();
  if (offsetParent) Object.defineProperty(HTMLElement.prototype, "offsetParent", offsetParent);
});
afterEach(cleanup);

const row = () => screen.getByRole("button", { name: /Isolated symptoms/ });

describe("IsolatedSymptoms", () => {
  it("renders nothing without observations", () => {
    const { container } = render(<IsolatedSymptoms observations={[]} today={TODAY} />);
    expect(container.innerHTML).toBe("");
  });

  it("is one row with the care-log count that opens a dialog", () => {
    render(<IsolatedSymptoms observations={observations} today={TODAY} />);
    expect(row().textContent).toContain("2 in your care log");
    expect(row().getAttribute("aria-haspopup")).toBe("dialog");
    expect(row().hasAttribute("aria-expanded")).toBe(false);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByText("QA knee pain")).toBeNull();
  });

  it("opens a sheet listing every observation with its date, title and note", async () => {
    render(<IsolatedSymptoms observations={observations} today={TODAY} />);
    await userEvent.click(row());
    const sheet = screen.getByRole("dialog", { name: "Isolated symptoms" });
    const knee = within(sheet).getByRole("link", { name: /QA knee pain/ });
    expect(knee.textContent).toContain("Yesterday");
    expect(knee.textContent).toContain("Sharp on stairs, gone by evening.");
    expect(knee.getAttribute("href")).toMatch(/^\/medical\/?#visits$/);
    const rash = within(sheet).getByRole("link", { name: /QA rash/ });
    expect(rash.textContent).toContain(formatDateLabel("2026-09-02", TODAY));
    expect(within(sheet).getByText(/One-off things you noticed and logged for a doctor.s visit/)).toBeTruthy();
    expect(within(sheet).getByRole("link", { name: "Add or edit under Health → Visits" }).getAttribute("href")).toMatch(/^\/medical\/?#visits$/);
  });

  it("closes from the close button", async () => {
    render(<IsolatedSymptoms observations={observations} today={TODAY} />);
    await userEvent.click(row());
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("opens from the keyboard and closes on Escape, handing focus back to the row", async () => {
    render(<IsolatedSymptoms observations={observations} today={TODAY} />);
    await userEvent.tab();
    expect(document.activeElement).toBe(row());
    await userEvent.keyboard("{Enter}");
    const sheet = screen.getByRole("dialog", { name: "Isolated symptoms" });
    expect(sheet.contains(document.activeElement)).toBe(true);
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(row()));
  });
});
