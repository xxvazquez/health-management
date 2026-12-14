// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Button } from "./Button";

afterEach(() => {
  cleanup();
});

describe("Button", () => {
  it("is a link when given an href, a button otherwise", () => {
    render(
      <>
        <Button href="/log">Back to Log</Button>
        <Button type="button">Send</Button>
      </>,
    );
    expect(screen.getByRole("link", { name: "Back to Log" }).getAttribute("href")).toBe("/log");
    expect(screen.getByRole("button", { name: "Send" })).toBeTruthy();
  });

  it("runs its action, and not while disabled", async () => {
    const onClick = vi.fn();
    const { rerender } = render(
      <Button type="button" onClick={onClick}>
        Save
      </Button>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onClick).toHaveBeenCalledTimes(1);
    rerender(
      <Button type="button" onClick={onClick} disabled>
        Save
      </Button>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("fills a primary button with its accent and readable text", () => {
    render(
      <Button type="button" accent="var(--series-1)">
        Add
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Add" });
    expect(button.style.background).toBe("var(--series-1)");
    expect(button.style.color).toBe("var(--on-accent)");
  });

  it("gives a standalone call to action the 44px tap height", () => {
    render(
      <Button type="button" size="lg">
        Connect
      </Button>,
    );
    expect(screen.getByRole("button", { name: "Connect" }).className).toContain("min-h-11");
  });
});
