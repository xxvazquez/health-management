// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { CategoryCards } from "./CategoryBrowser";
import type { LogCandidate } from "@/lib/logCandidates";

afterEach(cleanup);

function candidate(item: string, category: string): LogCandidate {
  return { key: `id-${item}`, item, itemType: "habit", category, itemIdentity: `id-${item}`, count: 0 };
}

const groups = [
  { category: "Morning", items: [candidate("QA stretch", "Morning"), candidate("QA water", "Morning")] },
  { category: "Evening", items: [candidate("QA read", "Evening")] },
];

function setup() {
  return render(
    <CategoryCards
      groups={groups}
      appearance={() => ({ color: "red", icon: "star" })}
      renderItem={(c) => (
        <button key={c.key} type="button">
          {c.item}
        </button>
      )}
    />,
  );
}

describe("CategoryCards", () => {
  it("shows every category's rows under a plain header with its count", () => {
    setup();
    const morning = screen.getByRole("region", { name: "Morning" });
    expect(within(morning).getByText("2")).toBeTruthy();
    expect(within(morning).getByRole("button", { name: "QA stretch" })).toBeTruthy();
    expect(within(morning).getByRole("button", { name: "QA water" })).toBeTruthy();
    expect(within(screen.getByRole("region", { name: "Evening" })).getByRole("button", { name: "QA read" })).toBeTruthy();
  });

  it("has no collapse control: the only buttons are the item rows", () => {
    const { container } = setup();
    expect(screen.queryByRole("button", { name: /Morning|Evening/ })).toBeNull();
    expect(container.querySelector("[aria-expanded]")).toBeNull();
    expect(screen.getAllByRole("button")).toHaveLength(3);
  });

  it("renders nothing without categories", () => {
    const { container } = render(<CategoryCards groups={[]} appearance={() => ({ color: "red", icon: "star" })} renderItem={() => null} />);
    expect(container.innerHTML).toBe("");
  });
});
