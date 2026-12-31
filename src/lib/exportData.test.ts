import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

const { stored } = vi.hoisted(() => ({ stored: {} as Record<string, Record<string, unknown>[]> }));
vi.mock("@/lib/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      let rows = stored[table] ?? [];
      const query = {
        select: () => query,
        order: () => query,
        eq: (column: string, value: unknown) => ((rows = rows.filter((row) => row[column] === value)), query),
        in: (column: string, values: unknown[]) => ((rows = rows.filter((row) => values.includes(row[column]))), query),
        range: async (from: number, to: number) => ({ data: rows.slice(from, to + 1), error: null }),
      };
      return query;
    },
  },
}));
const { buildExport, KEY_COLUMNS, RELATED_TABLES, TABLES: entries } = await import("./exportData");

const schema = readFileSync(join(__dirname, "../../supabase/schema.sql"), "utf8");

it("holds the shared tasks of both people with what was done, and nothing private of the other person", async () => {
  stored.partner_links = [{ id: "l", user_a_id: "you", user_b_id: "me" }];
  stored.home_tasks = [
    { id: "mine", owner_id: "me", is_shared: true },
    { id: "my routine", owner_id: "me", is_shared: false },
    { id: "yours", owner_id: "you", is_shared: true },
    { id: "your routine", owner_id: "you", is_shared: false },
    { id: "of others", owner_id: "stranger", is_shared: true },
  ];
  stored.home_task_entries = stored.home_tasks.map(({ id }) => ({ id: `${id} done`, task_id: id, person_id: "me", date: "2026-12-30" }));
  stored.home_settings = [{ owner_id: "you", prefs: {} }];
  stored.stool_logs = [{ id: "s", user_id: "you" }];
  const { tables, totalRows } = await buildExport("me");
  expect(tables.home_tasks.map((row) => (row as { id: string }).id)).toEqual(["mine", "my routine", "yours"]);
  expect(tables.home_task_entries.map((row) => (row as { id: string }).id)).toEqual(["mine done", "my routine done", "yours done"]);
  expect(tables.home_settings).toHaveLength(1);
  expect(tables.stool_logs).toEqual([]);
  expect(totalRows).toBe(7);
});

describe("export table list", () => {
  it("names a real table and the column that says whose row it is", () => {
    for (const { table, owner } of entries) {
      expect(["user_id", "owner_id", "completed_by", "person_id"]).toContain(owner);
      const block = schema.match(new RegExp(`create table public\\.${table} \\(([\\s\\S]*?)\\n\\);`));
      expect(block, `table ${table} missing from schema.sql`).toBeTruthy();
      expect(block![1], `${table} has no ${owner} column`).toContain(`${owner} uuid`);
    }
  });

  it("orders every table by columns it has", () => {
    for (const table of [...entries.map((entry) => entry.table), ...RELATED_TABLES]) {
      const block = schema.match(new RegExp(`create table public\\.${table} \\(([\\s\\S]*?)\\n\\);`))![1];
      for (const column of KEY_COLUMNS[table] ?? ["id"]) expect(block, `${table} has no ${column} column`).toMatch(new RegExp(`^\\s*${column} `, "m"));
    }
  });

  it("covers every table that holds the person's own data", () => {
    // Skipped on purpose: partner/push/digest/share/import plumbing.
    const NOT_EXPORTED = [
      "notes_digest_state",
      "partner_invites",
      "partner_links",
      "push_subscriptions",
      "wishlist_share_tokens",
      "health_import_tokens",
    ];
    const all = [...schema.matchAll(/^create table public\.([a-z_]+) \(/gm)].map((m) => m[1]);
    const exported = new Set<string>([...entries.map((e) => e.table), ...RELATED_TABLES]);
    expect(all.filter((t) => !exported.has(t) && !NOT_EXPORTED.includes(t))).toEqual([]);
  });
});
