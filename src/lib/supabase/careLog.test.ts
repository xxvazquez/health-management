import { beforeEach, describe, expect, it, vi } from "vitest";

const upsertDirect = vi.fn<(...args: unknown[]) => Promise<void>>(async () => {});
vi.mock("./client", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: "u1" } } } }) } } }));
vi.mock("./directWrite", () => ({
  upsertDirect: (...args: unknown[]) => upsertDirect(...args),
  deleteDirect: vi.fn(),
  deleteWhereDirect: vi.fn(),
  insertDirect: vi.fn(),
}));

const { updateCareEntry } = await import("./careLog");
type Entry = Parameters<typeof updateCareEntry>[0];

const entry: Entry = {
  id: "e1",
  happenedOn: "2026-12-10",
  kind: "observation",
  title: "Sharp pain",
  body: null,
  remindOn: null,
  supplementItemId: null,
  specialtyIds: ["dentist"],
  discussedOn: null,
  attachments: [],
  createdAt: "2026-12-10T10:00:00Z",
};
const sent = () => upsertDirect.mock.calls.at(-1)![3] as Record<string, unknown>;

beforeEach(() => upsertDirect.mockClear());

describe("discussed notes", () => {
  it("marks a note discussed and back again, keeping the note itself", async () => {
    const discussed = await updateCareEntry(entry, { discussedOn: "2026-12-15" });
    expect(sent()).toMatchObject({ id: "e1", title: "Sharp pain", happened_on: "2026-12-10", discussed_on: "2026-12-15" });
    const undone = await updateCareEntry(discussed, { discussedOn: null });
    expect(sent().discussed_on).toBeNull();
    expect(undone).toMatchObject({ title: "Sharp pain", specialtyIds: ["dentist"], discussedOn: null });
  });

  it("keeps the discussed date through an unrelated edit", async () => {
    await updateCareEntry({ ...entry, discussedOn: "2026-12-15" }, { title: "Sharp pain, left" });
    expect(sent().discussed_on).toBe("2026-12-15");
  });

  it("treats a note cached before the column existed as still to raise", async () => {
    const cached = { ...entry } as Partial<Entry>;
    delete cached.discussedOn;
    const next = await updateCareEntry(cached as Entry, { title: "x" });
    expect(next.discussedOn).toBeNull();
    expect(sent().discussed_on).toBeNull();
  });
});
