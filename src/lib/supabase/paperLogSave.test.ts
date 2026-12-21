import { describe, expect, it, vi } from "vitest";
import { getAllLogs, getAllOutboxEntries, putLogInternal } from "@/lib/db/indexedDb";

vi.mock("./outbox", () => ({ drainOutbox: vi.fn(async () => {}), retryOutboxEntry: vi.fn() }));

vi.mock("./client", () => ({
  supabase: {
    auth: { getSession: async () => ({ data: { session: { user: { id: "user-1" } } } }) },
  },
}));

describe("savePaperLogAndSync", () => {
  it("writes each dose as a daily record, skips days already logged and confirms the days", async () => {
    await putLogInternal({
      identity: "existing",
      itemIdentity: "mg",
      itemType: "supplement",
      date: "2026-11-02",
      value: 1,
      updatedAt: "2026-11-02T08:15:00.000Z",
      mealTag: "Morning",
      productId: null,
    });
    const { savePaperLogAndSync } = await import("./sync");
    const written = await savePaperLogAndSync(
      [
        { itemIdentity: "mg", date: "2026-11-01" },
        { itemIdentity: "mg", date: "2026-11-02" },
        { itemIdentity: "mg", date: "2026-11-02" },
        { itemIdentity: "vd", date: "2026-11-02" },
      ],
      [
        { itemIdentity: "mg", date: "2026-11-01" },
        { itemIdentity: "mg", date: "2026-11-02" },
        { itemIdentity: "vd", date: "2026-11-02" },
      ],
    );

    expect(written.map((l) => `${l.itemIdentity}|${l.date}`)).toEqual(["mg|2026-11-01", "vd|2026-11-02"]);
    const logs = await getAllLogs();
    // The existing record is untouched and not doubled.
    expect(logs.filter((l) => l.itemIdentity === "mg" && l.date === "2026-11-02")).toEqual([expect.objectContaining({ identity: "existing", mealTag: "Morning" })]);
    // A paper dose carries its date, stamped at the start of that day.
    const nov1 = written[0];
    expect(new Date(nov1.updatedAt!).getHours()).toBe(0);
    expect(nov1).toMatchObject({ itemType: "supplement", value: 1, mealTag: null });

    const outbox = await getAllOutboxEntries();
    expect(outbox.filter((e) => e.table === "supplement_logs").map((e) => (e.payload as { id: string }).id).sort()).toEqual(written.map((l) => l.identity).sort());
    // One paper day per supplement and date; none where magnesium already
    // had its own record, and nothing for a supplement not entered.
    const paperDays = outbox.filter((e) => e.table === "supplement_paper_days").map((e) => ({ op: e.op, payload: e.payload as { item_id: string; date: string } }));
    expect(paperDays.sort((a, b) => `${a.payload.item_id}${a.payload.date}`.localeCompare(`${b.payload.item_id}${b.payload.date}`))).toEqual([
      { op: "insert", payload: { user_id: "user-1", item_id: "mg", date: "2026-11-01" } },
      { op: "insert", payload: { user_id: "user-1", item_id: "vd", date: "2026-11-02" } },
    ]);
  });
});
