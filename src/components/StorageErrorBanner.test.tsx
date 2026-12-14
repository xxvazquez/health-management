// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StorageErrorBanner } from "./StorageErrorBanner";
import { putItem } from "@/lib/db/indexedDb";
import { reportSaveFailure } from "@/lib/saveFailure";
import type { RawItem } from "@/lib/types";

vi.mock("@/lib/supabase/client", () => ({
  supabase: { from: () => ({ upsert: async () => ({ error: { code: "23514", message: "check violation" } }) }) },
}));

afterEach(() => {
  cleanup();
});

const item: RawItem = {
  identity: "storage-item-1",
  itemType: "food",
  rawName: "Pear",
  category: "Fruit",
  categoryId: null,
  isArchived: false,
  createdDate: "2026-01-01",
  reminderTime: null,
  unit: null,
};

describe("StorageErrorBanner", () => {
  it("renders nothing until a local write fails", () => {
    const { container } = render(<StorageErrorBanner />);
    expect(container).toBeEmptyDOMElement();
  });

  it("appears when a local write hits a full disk, and can be dismissed", async () => {
    const original = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function () {
      throw new DOMException("disk full", "QuotaExceededError");
    };
    try {
      render(<StorageErrorBanner />);
      await act(async () => {
        await expect(putItem(item)).rejects.toThrow("disk full");
      });
      expect(screen.getByRole("alert")).toHaveTextContent(/out of storage space/);

      await userEvent.setup().click(screen.getByText("Dismiss"));
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    } finally {
      IDBObjectStore.prototype.put = original;
    }
  });

  it("ignores an ordinary error that isn't a storage failure", async () => {
    const { withDataLock } = await import("@/lib/db/indexedDb");
    render(<StorageErrorBanner />);
    await act(async () => {
      await expect(withDataLock(async () => Promise.reject(new Error("No workout item found")))).rejects.toThrow();
    });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("appears when the server refuses a change", async () => {
    const { upsertDirect } = await import("@/lib/supabase/directWrite");
    render(<StorageErrorBanner />);
    await act(async () => {
      await expect(upsertDirect("user-1", "journal_entries", "row-1", { id: "row-1" })).rejects.toThrow("check violation");
    });
    expect(screen.getByRole("alert")).toHaveTextContent(/couldn't be saved, so it was undone/);
  });

  it("says a change couldn't be saved when a screen reports a failed save, without technical detail", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    render(<StorageErrorBanner />);
    act(() => reportSaveFailure(new Error("TypeError: x is undefined")));
    expect(screen.getByRole("alert")).toHaveTextContent("A change couldn't be saved. Try it again.");
    expect(screen.getByRole("alert")).not.toHaveTextContent(/TypeError/);
    vi.restoreAllMocks();
  });

  it("keeps a storage problem's message when the same save is also reported as failed", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const original = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function () {
      throw new DOMException("disk full", "QuotaExceededError");
    };
    try {
      render(<StorageErrorBanner />);
      await act(async () => {
        await expect(putItem(item)).rejects.toThrow("disk full");
        reportSaveFailure(new Error("disk full"));
      });
      expect(screen.getByRole("alert")).toHaveTextContent(/out of storage space/);
    } finally {
      IDBObjectStore.prototype.put = original;
      vi.restoreAllMocks();
    }
  });
});
