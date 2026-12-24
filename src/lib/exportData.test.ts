import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { KEY_COLUMNS, RELATED_TABLES, TABLES as entries } from "./exportData";

const schema = readFileSync(join(__dirname, "../../supabase/schema.sql"), "utf8");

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
