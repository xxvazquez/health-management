// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { ContentContainer } from "./ContentContainer";

let pathname = "/";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

afterEach(() => {
  cleanup();
});

function widthFor(path: string) {
  pathname = path;
  render(
    <ContentContainer>
      <p>page</p>
    </ContentContainer>,
  );
  const box = screen.getByText("page").parentElement as HTMLElement;
  const width = box.className.split(" ").filter((c) => c.startsWith("max-w-"));
  cleanup();
  return width;
}

describe("ContentContainer", () => {
  it.each([
    ["/notes", "max-w-5xl"],
    ["/help", "max-w-3xl"],
    ["/log", "max-w-6xl"],
    ["/analytics", "max-w-6xl"],
    ["/agenda", "max-w-[720px]"],
    ["/medical", "max-w-4xl"],
    ["/personal", "max-w-4xl"],
    ["/manage", "max-w-5xl"],
    ["/manage/nutrition-evidence", "max-w-4xl"],
  ])("gives %s one width, %s", (path, width) => {
    expect(widthFor(path)).toEqual([width]);
  });

  it("matches a trailing slash and sub-pages, but not a lookalike prefix", () => {
    expect(widthFor("/agenda/")).toEqual(["max-w-[720px]"]);
    expect(widthFor("/log/anything")).toEqual(["max-w-6xl"]);
    expect(widthFor("/notesy")).toEqual(["max-w-4xl"]);
  });

  it("never centres the page: no auto margins, full width up to the cap", () => {
    pathname = "/agenda";
    render(
      <ContentContainer>
        <p>page</p>
      </ContentContainer>,
    );
    const box = screen.getByText("page").parentElement as HTMLElement;
    expect(box.className).toContain("w-full");
    expect(box.className).not.toMatch(/\bmx-auto\b/);
  });
});
